import { randomUUID } from 'crypto'
import {
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
} from '@prisma/client'
import { Cause, Data, Effect, Exit, Option } from 'effect'
import { MercadoPagoClient } from '../../lib/mercado-pago.client'
import { prisma } from '../../lib/prisma'
import { RenewSubscriptionFromPaymentService } from '../subscription/renew-subscription-from-payment.service'
import { getSubscriptionPlanOffer } from '../subscription/subscription-plans.config'
import { WalletService } from '../wallet/wallet.service'
import {
  normalizeMercadoPagoPaymentEvent,
  validateMercadoPagoPayment,
} from './mercado-pago-payment.helpers'
import { minimizeMercadoPagoPayload } from '../../security/privacy'

/**
 * Webhook de pagamento do Mercado Pago como Effect (v3).
 *
 * A transação continua com o mesmo callback: mesma checagem de idempotência
 * (`paymentWebhookEvent` + P2002), mesmas transições de status, mesmo
 * `WalletService.credit`/renovação de assinatura, mesma ordem de escritas e
 * nenhuma chamada extra ao MP. Os erros de domínio viram `Data.TaggedError` e
 * a borda `execute` relança exatamente o erro que o chamador já recebia: os
 * mesmos `AppError` vindos do cliente do MP e os mesmos `Error` de falha
 * interna, com a mesma mensagem — o error-handler responde igual.
 */

export class WebhookAccessTokenMissing extends Data.TaggedError(
  'WebhookAccessTokenMissing'
)<{}> {}

/** Falha ao consultar o MP; o `cause` original é relançado na borda. */
export class WebhookProviderFailure extends Data.TaggedError(
  'WebhookProviderFailure'
)<{
  readonly operation: string
  readonly cause: unknown
}> {}

/**
 * Falha dentro do `prisma.$transaction` (inclui os `Error` de domínio lançados
 * no callback); o `cause` original é relançado na borda.
 */
export class WebhookTransactionFailure extends Data.TaggedError(
  'WebhookTransactionFailure'
)<{
  readonly cause: unknown
}> {}

export type WebhookFailure =
  | WebhookAccessTokenMissing
  | WebhookProviderFailure
  | WebhookTransactionFailure

function mapMpStatus(mpStatus: string): PaymentStatus {
  switch (mpStatus) {
    case 'approved':
      return PaymentStatus.APPROVED
    case 'rejected':
      return PaymentStatus.REJECTED
    case 'cancelled':
      return PaymentStatus.CANCELLED
    case 'refunded':
      return PaymentStatus.REFUNDED
    default:
      return PaymentStatus.PENDING
  }
}

const processWebhook = (event: unknown) =>
  Effect.gen(function* () {
    const normalizedEvent = normalizeMercadoPagoPaymentEvent(
      event as { id?: string | number; data?: { id?: string | number } }
    )
    if (!normalizedEvent) return

    const accessToken = process.env.MP_ACCESS_TOKEN
    if (!accessToken) {
      return yield* Effect.fail(new WebhookAccessTokenMissing())
    }

    const mpClient = new MercadoPagoClient(accessToken)
    const mpPayment = yield* Effect.tryPromise({
      try: () => mpClient.getPayment(normalizedEvent.externalPaymentId),
      catch: cause =>
        new WebhookProviderFailure({ operation: 'getPayment', cause }),
    })

    yield* Effect.tryPromise({
      try: () =>
        prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          try {
            await tx.paymentWebhookEvent.create({
              data: {
                id: randomUUID(),
                provider: PaymentProvider.MERCADO_PAGO,
                externalEventId: normalizedEvent.externalEventId,
                payload: minimizeMercadoPagoPayload(mpPayment),
              },
            })
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            ) {
              return
            }
            throw error
          }

          const externalReference =
            typeof mpPayment.external_reference === 'string'
              ? mpPayment.external_reference
              : null
          const payment = externalReference
            ? await tx.payment.findUnique({
                where: { externalReference },
              })
            : null

          if (!payment) {
            await tx.auditLog.create({
              data: {
                action: 'PAYMENT_WEBHOOK_UNMATCHED',
                entity: 'PAYMENT_WEBHOOK_EVENT',
                entityId: normalizedEvent.externalEventId,
                metadata: {
                  externalPaymentId: normalizedEvent.externalPaymentId,
                  externalReference,
                  status: mpPayment.status ?? null,
                },
              },
            })
            return
          }

          if (payment.processedAt) {
            await tx.auditLog.create({
              data: {
                userId: payment.userId,
                action: 'PAYMENT_WEBHOOK_ALREADY_PROCESSED',
                entity: 'PAYMENT',
                entityId: payment.id,
                metadata: {
                  externalEventId: normalizedEvent.externalEventId,
                  externalPaymentId: normalizedEvent.externalPaymentId,
                  status: payment.status,
                },
              },
            })
            return
          }

          if (mpPayment.status !== 'approved') {
            const status = mapMpStatus(String(mpPayment.status ?? ''))
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status,
                externalPaymentId: normalizedEvent.externalPaymentId,
              },
            })
            await tx.auditLog.create({
              data: {
                userId: payment.userId,
                action: 'PAYMENT_STATUS_UPDATED_FROM_WEBHOOK',
                entity: 'PAYMENT',
                entityId: payment.id,
                metadata: {
                  externalEventId: normalizedEvent.externalEventId,
                  externalPaymentId: normalizedEvent.externalPaymentId,
                  previousStatus: payment.status,
                  status,
                  mpStatus: mpPayment.status ?? null,
                },
              },
            })
            return
          }

          const validation = validateMercadoPagoPayment(payment, mpPayment)
          if (!validation.valid) {
            await tx.auditLog.create({
              data: {
                userId: payment.userId,
                action: 'PAYMENT_WEBHOOK_VALIDATION_FAILED',
                entity: 'PAYMENT',
                entityId: payment.id,
                metadata: {
                  reason: validation.reason,
                  externalEventId: normalizedEvent.externalEventId,
                  externalPaymentId: normalizedEvent.externalPaymentId,
                  expectedAmountCents: payment.amountCents,
                  receivedAmount: mpPayment.transaction_amount ?? null,
                  receivedCurrency: mpPayment.currency_id ?? null,
                },
              },
            })
            return
          }

          if (payment.purpose === PaymentPurpose.WALLET_CREDIT) {
            await WalletService.credit(
              payment.userId,
              payment.coinsAmount + payment.bonusCoins,
              `Pagamento Mercado Pago ${normalizedEvent.externalPaymentId}`,
              tx
            )
          } else {
            if (!payment.subscriptionPlan) {
              throw new Error(`Pagamento ${payment.id} sem plano de assinatura`)
            }
            const subscriptionPackage = payment.subscriptionPackageId
              ? getSubscriptionPlanOffer(payment.subscriptionPackageId)
              : null
            // Compatibilidade para checkouts pendentes criados antes da migração.
            const validityMonths = payment.subscriptionValidityMonths
              ?? (payment.subscriptionPlan === 'MONTHLY' ? 1 : 12)
            const packageId = subscriptionPackage?.id
              ?? payment.subscriptionPackageId
              ?? `legacy_${payment.subscriptionPlan.toLowerCase()}`

            if (validityMonths !== 1 && validityMonths !== 12) {
              throw new Error(`Pagamento ${payment.id} com vigência de assinatura inválida`)
            }
            if (subscriptionPackage && subscriptionPackage.validityMonths !== validityMonths) {
              throw new Error(`Pagamento ${payment.id} diverge do pacote de assinatura`)
            }

            await RenewSubscriptionFromPaymentService.execute(
              {
                userId: payment.userId,
                plan: payment.subscriptionPlan,
                packageId,
                validityMonths,
              },
              tx
            )
          }

          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.APPROVED,
              isCredited: payment.purpose === PaymentPurpose.WALLET_CREDIT,
              processedAt: new Date(),
              externalPaymentId: normalizedEvent.externalPaymentId,
            },
          })

          await tx.auditLog.create({
            data: {
              userId: payment.userId,
              action:
                payment.purpose === PaymentPurpose.WALLET_CREDIT
                  ? 'PAYMENT_APPROVED_AND_CREDITED'
                  : 'SUBSCRIPTION_PAYMENT_APPROVED',
              entity: 'PAYMENT',
              entityId: payment.id,
              metadata: {
                externalEventId: normalizedEvent.externalEventId,
                externalPaymentId: normalizedEvent.externalPaymentId,
                previousStatus: payment.status,
                status: PaymentStatus.APPROVED,
                purpose: payment.purpose,
                amountCents: payment.amountCents,
                subscriptionPackageId: payment.subscriptionPackageId ?? null,
                subscriptionValidityMonths: payment.subscriptionValidityMonths ?? null,
              },
            },
          })
        }),
      catch: cause => new WebhookTransactionFailure({ cause }),
    })
  })

/* -------------------------------------------------------------------------- */
/* Borda legada (Promise)                                                      */
/* -------------------------------------------------------------------------- */

function legacyError(error: WebhookFailure): unknown {
  switch (error._tag) {
    case 'WebhookAccessTokenMissing':
      return new Error('MP_ACCESS_TOKEN nao configurado')
    case 'WebhookProviderFailure':
    case 'WebhookTransactionFailure':
      return error.cause
  }
}

async function runWebhook(
  effect: Effect.Effect<void, WebhookFailure>
): Promise<void> {
  const exit = await Effect.runPromiseExit(effect)

  if (Exit.isSuccess(exit)) return

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) throw legacyError(failure.value)

  throw Cause.squash(exit.cause)
}

export class ProcessMercadoPagoWebhookService {
  static async execute(event: unknown): Promise<void> {
    return runWebhook(processWebhook(event))
  }
}

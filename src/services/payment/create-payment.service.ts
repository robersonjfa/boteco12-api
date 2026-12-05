import { randomUUID } from 'crypto'
import {
  PaymentMethod,
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
} from '@prisma/client'
import { Cause, Data, Effect, Exit, Option } from 'effect'
import { AppError } from '../../errors/AppError'
import { MercadoPagoClient } from '../../lib/mercado-pago.client'
import { prisma } from '../../lib/prisma'
import {
  getMercadoPagoCheckoutUrl,
  getMercadoPagoNotificationUrl,
  getMercadoPagoPaymentMethods,
} from './mercado-pago-payment.helpers'

/**
 * Checkout de carteira via Mercado Pago como Effect (v3).
 *
 * A lógica de dinheiro continua exatamente a mesma: os valores persistidos
 * (`amountCents`, `coinsAmount`, `bonusCoins`, `unit_price`, `status`,
 * `external_reference`) e a ordem das escritas não mudam, e os dois
 * `prisma.$transaction` mantêm os mesmos callbacks. O que muda é o controle de
 * falhas: os casos de domínio viram erros tipados (`Data.TaggedError`) e a
 * borda `execute` relança os mesmos erros de antes — os mesmos `AppError`
 * (status, code, mensagem e details) e, para falhas de MP/persistência, o erro
 * original que o chamador já recebia.
 */

interface CreatePaymentParams {
  userId: string
  packageId: string
  method: PaymentMethod
}

function getFrontendUrl() {
  return (
    process.env.FRONTEND_ORIGIN?.split(',')[0]?.trim()?.replace(/\/+$/, '') ||
    'https://www.boteco12.com'
  )
}

/* -------------------------------------------------------------------------- */
/* Erros tipados                                                               */
/* -------------------------------------------------------------------------- */

export class PaymentAccessTokenMissing extends Data.TaggedError(
  'PaymentAccessTokenMissing'
)<{}> {}

export class PaymentPackageUnavailable extends Data.TaggedError(
  'PaymentPackageUnavailable'
)<{}> {}

export class PaymentUserNotFound extends Data.TaggedError(
  'PaymentUserNotFound'
)<{}> {}

export class PaymentCheckoutUrlMissing extends Data.TaggedError(
  'PaymentCheckoutUrlMissing'
)<{}> {}

/** Falha ao ler/gravar no banco; o `cause` original é relançado na borda. */
export class PaymentPersistenceError extends Data.TaggedError(
  'PaymentPersistenceError'
)<{
  readonly operation: string
  readonly cause: unknown
}> {}

/** Falha do Mercado Pago; o `cause` original é relançado na borda. */
export class PaymentProviderError extends Data.TaggedError(
  'PaymentProviderError'
)<{
  readonly operation: string
  readonly cause: unknown
}> {}

export type CreatePaymentFailure =
  | PaymentAccessTokenMissing
  | PaymentPackageUnavailable
  | PaymentUserNotFound
  | PaymentCheckoutUrlMissing
  | PaymentPersistenceError
  | PaymentProviderError

/* -------------------------------------------------------------------------- */
/* Helpers Effect                                                              */
/* -------------------------------------------------------------------------- */

function persistence<A>(
  operation: string,
  run: () => Promise<A>
): Effect.Effect<A, PaymentPersistenceError> {
  return Effect.tryPromise({
    try: run,
    catch: cause => new PaymentPersistenceError({ operation, cause }),
  })
}

function provider<A>(
  operation: string,
  run: () => Promise<A>
): Effect.Effect<A, PaymentProviderError> {
  return Effect.tryPromise({
    try: run,
    catch: cause => new PaymentProviderError({ operation, cause }),
  })
}

/* -------------------------------------------------------------------------- */
/* Fluxo                                                                       */
/* -------------------------------------------------------------------------- */

const createPaymentCheckout = (params: CreatePaymentParams) =>
  Effect.gen(function* () {
    const accessToken = process.env.MP_ACCESS_TOKEN
    if (!accessToken) {
      return yield* Effect.fail(new PaymentAccessTokenMissing())
    }

    const [pkg, user] = yield* persistence('load-checkout-context', () =>
      Promise.all([
        prisma.paymentPackage.findUnique({ where: { id: params.packageId } }),
        prisma.user.findUnique({
          where: { id: params.userId },
          select: { id: true, name: true, email: true },
        }),
      ])
    )

    if (!pkg || !pkg.isActive) {
      return yield* Effect.fail(new PaymentPackageUnavailable())
    }
    if (!user) {
      return yield* Effect.fail(new PaymentUserNotFound())
    }

    const paymentId = randomUUID()
    const externalReference = `f12_${paymentId}`
    const frontendUrl = getFrontendUrl()

    const payment = yield* persistence('create-payment', () =>
      prisma.$transaction(async tx => {
        const created = await tx.payment.create({
          data: {
            id: paymentId,
            userId: params.userId,
            provider: PaymentProvider.MERCADO_PAGO,
            method: params.method,
            purpose: PaymentPurpose.WALLET_CREDIT,
            status: PaymentStatus.PENDING,
            packageId: pkg.id,
            amountCents: pkg.amountCents,
            coinsAmount: pkg.coinsAmount,
            bonusCoins: pkg.bonusCoins,
            externalReference,
          },
        })

        await tx.auditLog.create({
          data: {
            userId: params.userId,
            action: 'PAYMENT_CREATED',
            entity: 'PAYMENT',
            entityId: created.id,
            metadata: {
              provider: created.provider,
              method: created.method,
              purpose: created.purpose,
              packageId: created.packageId,
              amountCents: created.amountCents,
              coinsAmount: created.coinsAmount,
              bonusCoins: created.bonusCoins,
              externalReference: created.externalReference,
            },
          },
        })

        return created
      })
    )

    const preferencePayload = {
      items: [
        {
          id: pkg.id,
          title: pkg.label,
          description: `${pkg.coinsAmount + pkg.bonusCoins} tampinhas Boteco12`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: pkg.amountCents / 100,
        },
      ],
      payer: { email: user.email, name: user.name },
      external_reference: externalReference,
      metadata: {
        checkout_type: 'wallet_credit',
        payment_id: payment.id,
        user_id: user.id,
        package_id: pkg.id,
      },
      back_urls: {
        success: `${frontendUrl}/bar?checkout=success`,
        failure: `${frontendUrl}/bar?checkout=failure`,
        pending: `${frontendUrl}/bar?checkout=pending`,
      },
      auto_return: 'approved',
      payment_methods: getMercadoPagoPaymentMethods(params.method),
      ...(getMercadoPagoNotificationUrl()
        ? { notification_url: getMercadoPagoNotificationUrl() }
        : {}),
    }

    const mp = new MercadoPagoClient(accessToken)
    const preference = yield* provider('createPreference', () =>
      mp.createPreference(preferencePayload, payment.id)
    )
    const checkoutUrl = getMercadoPagoCheckoutUrl(preference, accessToken)

    if (!preference.id || !checkoutUrl) {
      return yield* Effect.fail(new PaymentCheckoutUrlMissing())
    }

    yield* persistence('save-checkout', () =>
      prisma.$transaction(async tx => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            externalPreferenceId: String(preference.id),
            checkoutUrl,
          },
        })
        await tx.auditLog.create({
          data: {
            userId: params.userId,
            action: 'PAYMENT_CHECKOUT_CREATED',
            entity: 'PAYMENT',
            entityId: payment.id,
            metadata: {
              externalPreferenceId: String(preference.id),
            },
          },
        })
      })
    )

    return {
      paymentId: payment.id,
      externalPaymentId: payment.externalPaymentId,
      preferenceId: String(preference.id),
      status: payment.status,
      checkoutUrl,
    }
  })

/* -------------------------------------------------------------------------- */
/* Borda legada (Promise + AppError)                                           */
/* -------------------------------------------------------------------------- */

function legacyError(error: CreatePaymentFailure): unknown {
  switch (error._tag) {
    case 'PaymentAccessTokenMissing':
      return AppError.internal(
        'Checkout indisponível no momento',
        'mp_access_token_missing'
      )
    case 'PaymentPackageUnavailable':
      return AppError.badRequest(
        'Pacote inválido ou indisponível',
        'invalid_payment_package'
      )
    case 'PaymentUserNotFound':
      return AppError.notFound('Usuário', 'user_not_found')
    case 'PaymentCheckoutUrlMissing':
      return AppError.internal(
        'Mercado Pago não retornou uma URL de checkout',
        'mp_checkout_url_missing'
      )
    case 'PaymentPersistenceError':
    case 'PaymentProviderError':
      return error.cause
  }
}

async function runCreatePayment<A>(
  effect: Effect.Effect<A, CreatePaymentFailure>
): Promise<A> {
  const exit = await Effect.runPromiseExit(effect)

  if (Exit.isSuccess(exit)) return exit.value

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) throw legacyError(failure.value)

  throw Cause.squash(exit.cause)
}

export class CreatePaymentService {
  static async execute(params: CreatePaymentParams) {
    return runCreatePayment(createPaymentCheckout(params))
  }
}

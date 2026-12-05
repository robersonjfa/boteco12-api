import { Either, Effect } from 'effect'

import { prisma } from '../../lib/prisma'
import { logger } from '../../lib/logger'
import { safeErrorForLog } from '../../security/privacy'
import {
  MercadoPagoService,
  makeMercadoPagoService,
  mercadoPagoBaseUrl,
} from '../../lib/effect/mercado-pago.service'
import { runEffectPromise } from '../../lib/effect/runtime'

type RevalidationSummary = {
  expiredFixedTerm: number
  revalidatedExternal: number
  updatedExternal: number
  failedExternal: number
}

const toError = (cause: unknown): Error =>
  cause instanceof Error ? cause : new Error(String(cause))

const STATUS_MAP: Record<string, 'ACTIVE' | 'CANCELLED' | 'EXPIRED'> = {
  authorized: 'ACTIVE',
  paused: 'ACTIVE',
  cancelled: 'CANCELLED',
  expired: 'EXPIRED',
}

/**
 * Revalida assinaturas ativas no Mercado Pago
 *
 * EXECUÇÃO:
 * - Job interno
 * - Pode rodar 1x ao dia
 *
 * FUNÇÃO:
 * - Corrigir estados inconsistentes
 * - Garantir que a assinatura local esteja correta
 *
 * NÃO:
 * - Não cria pagamento
 * - Não credita wallet
 * - Não altera histórico
 *
 * Primeiro job migrado para Effect: o fluxo roda em `Effect.gen`, as falhas
 * pontuais do MP/prisma são capturadas por assinatura (`Effect.either`) e o
 * `MercadoPagoService` aplica os retries seguros do item 2. A execução segue
 * sequencial (`concurrency: 1`) e a API pública continua `Promise`.
 */
export class RevalidateActiveSubscriptionsService {
  static async execute(now = new Date()): Promise<RevalidationSummary> {
    const program = Effect.gen(function* () {
      const expiredFixedTerm = yield* Effect.tryPromise({
        try: () =>
          prisma.subscription.updateMany({
            where: {
              status: 'ACTIVE',
              endAt: { lte: now },
              externalSubscriptionId: null,
            },
            data: { status: 'EXPIRED' },
          }),
        catch: toError,
      })

      const accessToken = process.env.MP_ACCESS_TOKEN
      if (!accessToken) {
        return {
          expiredFixedTerm: expiredFixedTerm.count,
          revalidatedExternal: 0,
          updatedExternal: 0,
          failedExternal: 0,
        }
      }

      /**
       * 1️⃣ Buscar assinaturas ativas locais (Mercado Pago)
       */
      const activeSubscriptions = yield* Effect.tryPromise({
        try: () =>
          prisma.subscription.findMany({
            where: {
              provider: 'MERCADO_PAGO',
              status: 'ACTIVE',
              externalSubscriptionId: {
                not: null,
              },
            },
          }),
        catch: toError,
      })

      const reconcile = (
        subscription: (typeof activeSubscriptions)[number]
      ) =>
        Effect.gen(function* () {
          /**
           * 2️⃣ Buscar estado real no MP
           */
          const mpSubscription = yield* Effect.flatMap(
            MercadoPagoService,
            service =>
              service.getSubscription(
                subscription.externalSubscriptionId!
              )
          )

          /**
           * 3️⃣ Mapear status
           */
          const mappedStatus =
            STATUS_MAP[mpSubscription.status] ?? 'EXPIRED'

          /**
           * 4️⃣ Atualizar assinatura se necessário
           */
          if (mappedStatus === subscription.status) return false

          yield* Effect.tryPromise({
            try: () =>
              prisma.subscription.update({
                where: {
                  id: subscription.id,
                },
                data: {
                  status: mappedStatus,
                  endAt: mpSubscription.end_date
                    ? new Date(mpSubscription.end_date)
                    : subscription.endAt,
                },
              }),
            catch: toError,
          })

          return true
        })

      const mercadoPago = makeMercadoPagoService({
        accessToken,
        baseUrl: mercadoPagoBaseUrl(),
      })

      /**
       * Falha pontual não interrompe o job: cada assinatura é isolada em
       * `Effect.either` e o loop segue na ordem original.
       */
      const outcomes = yield* Effect.forEach(
        activeSubscriptions,
        subscription => reconcile(subscription).pipe(Effect.either),
        { concurrency: 1 }
      ).pipe(
        Effect.provideService(MercadoPagoService, mercadoPago)
      )

      let updatedExternal = 0
      let failedExternal = 0

      for (const [index, outcome] of outcomes.entries()) {
        if (Either.isRight(outcome)) {
          if (outcome.right) updatedExternal += 1
          continue
        }

        failedExternal += 1
        logger.error(
          {
            subscriptionId: activeSubscriptions[index]?.id,
            err: safeErrorForLog(outcome.left),
          },
          'Subscription revalidation failed'
        )
      }

      return {
        expiredFixedTerm: expiredFixedTerm.count,
        revalidatedExternal: activeSubscriptions.length,
        updatedExternal,
        failedExternal,
      }
    })

    return runEffectPromise(program)
  }
}

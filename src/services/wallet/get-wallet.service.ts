import { Cause, Data, Effect, Exit, Option } from 'effect'
import { prisma } from '../../lib/prisma'

/**
 * Consulta da carteira como Effect (v3).
 *
 * Mantém o mesmo contrato da borda: `{ balance, updatedAt }`, com saldo 0 e
 * `updatedAt` agora quando não existe carteira, e o erro original de banco
 * relançado (o controller já responde 500 genérico).
 */

export class WalletQueryError extends Data.TaggedError('WalletQueryError')<{
  readonly operation: string
  readonly cause: unknown
}> {}

const getWallet = (userId: string) =>
  Effect.gen(function* () {
    const wallet = yield* Effect.tryPromise({
      try: () =>
        prisma.wallet.findUnique({
          where: { userId },
          select: {
            balance: true,
            updatedAt: true,
          },
        }),
      catch: cause =>
        new WalletQueryError({ operation: 'wallet.findUnique', cause }),
    })

    if (!wallet) {
      return {
        balance: 0,
        updatedAt: new Date().toISOString(),
      }
    }

    return {
      balance: wallet.balance,
      updatedAt: wallet.updatedAt.toISOString(),
    }
  })

async function runWalletQuery<A>(
  effect: Effect.Effect<A, WalletQueryError>
): Promise<A> {
  const exit = await Effect.runPromiseExit(effect)

  if (Exit.isSuccess(exit)) return exit.value

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) throw failure.value.cause

  throw Cause.squash(exit.cause)
}

export class GetWalletService {
  static async execute(userId: string) {
    return runWalletQuery(getWallet(userId))
  }
}

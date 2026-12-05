import { prisma } from '../../lib/prisma'
import { WalletTransactionType, Prisma } from '@prisma/client'
import { Cause, Data, Effect, Exit, Option } from 'effect'
import { AppError } from '../../errors/AppError'

/**
 * Carteira de tampinhas como Effect (v3).
 *
 * Regras de dinheiro preservadas:
 * - validação de débito (`Number.isInteger` e `amount > 0`) antes de qualquer
 *   transação, com o mesmo `AppError`;
 * - débito com `wallet.updateMany` condicionado a `balance >= amount`, que é a
 *   proteção contra saldo negativo em concorrência;
 * - ledger `CREDIT`/`DEBIT` e `increment`/`decrement` na mesma ordem de antes;
 * - crédito/débito recebem opcionalmente o `tx` do chamador: quando ele vem,
 *   todas as escritas usam esse client e nenhuma transação nova é aberta. Sem
 *   `tx`, continua um único `prisma.$transaction` com o mesmo callback.
 *
 * Erros de domínio são `Data.TaggedError`; a borda relança os mesmos
 * `AppError` (status, code, mensagem e details) ou o erro original de
 * persistência. Nenhum retry foi adicionado.
 */

export class InvalidWalletAmount extends Data.TaggedError(
  'InvalidWalletAmount'
)<{
  readonly amount: number
}> {}

export class InsufficientWalletBalance extends Data.TaggedError(
  'InsufficientWalletBalance'
)<{
  readonly required: number
  readonly available: number
}> {}

/** Falha de banco; o `cause` original é relançado na borda. */
export class WalletPersistenceError extends Data.TaggedError(
  'WalletPersistenceError'
)<{
  readonly operation: string
  readonly cause: unknown
}> {}

export type WalletFailure =
  | InvalidWalletAmount
  | InsufficientWalletBalance
  | WalletPersistenceError

function txCall<A>(
  operation: string,
  run: () => Promise<A>
): Effect.Effect<A, WalletPersistenceError> {
  return Effect.tryPromise({
    try: run,
    catch: cause => new WalletPersistenceError({ operation, cause }),
  })
}

function creditInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  description?: string
) {
  return Effect.gen(function* () {
    const wallet = yield* txCall('wallet.upsert', () =>
      tx.wallet.upsert({
        where: { userId },
        update: {},
        create: { userId },
      })
    )

    yield* txCall('walletLedger.create', () =>
      tx.walletLedger.create({
        data: {
          walletId: wallet.id,
          type: WalletTransactionType.CREDIT,
          amount,
          description,
        },
      })
    )

    yield* txCall('wallet.update', () =>
      tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: amount } },
      })
    )

    return wallet
  })
}

function debitInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  description?: string
) {
  return Effect.gen(function* () {
    const wallet = yield* txCall('wallet.findUnique', () =>
      tx.wallet.findUnique({
        where: { userId },
      })
    )

    if (!wallet || wallet.balance < amount) {
      return yield* Effect.fail(
        new InsufficientWalletBalance({
          required: amount,
          available: wallet?.balance ?? 0,
        })
      )
    }

    const debit = yield* txCall('wallet.updateMany', () =>
      tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: amount } },
        data: { balance: { decrement: amount } },
      })
    )

    if (debit.count !== 1) {
      return yield* Effect.fail(
        new InsufficientWalletBalance({
          required: amount,
          available: wallet.balance,
        })
      )
    }

    yield* txCall('walletLedger.create', () =>
      tx.walletLedger.create({
        data: {
          walletId: wallet.id,
          type: WalletTransactionType.DEBIT,
          amount,
          description,
        },
      })
    )

    return wallet
  })
}

/* -------------------------------------------------------------------------- */
/* Borda legada (Promise + AppError)                                           */
/* -------------------------------------------------------------------------- */

function legacyError(error: WalletFailure): unknown {
  switch (error._tag) {
    case 'InvalidWalletAmount':
      return AppError.badRequest(
        'Valor de débito inválido',
        'invalid_wallet_amount'
      )
    case 'InsufficientWalletBalance':
      return AppError.badRequest(
        'Saldo de tampinhas insuficiente',
        'insufficient_wallet_balance',
        {
          required: error.required,
          available: error.available,
        }
      )
    case 'WalletPersistenceError':
      return error.cause
  }
}

async function runWallet<A>(
  effect: Effect.Effect<A, WalletFailure>
): Promise<A> {
  const exit = await Effect.runPromiseExit(effect)

  if (Exit.isSuccess(exit)) return exit.value

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) throw legacyError(failure.value)

  throw Cause.squash(exit.cause)
}

export class WalletService {
  static async getOrCreateWallet(userId: string) {
    return runWallet(
      txCall('wallet.upsert', () =>
        prisma.wallet.upsert({
          where: { userId },
          update: {},
          create: { userId },
        })
      )
    )
  }

  /**
   * Crédito de coins
   * - Usado apenas por webhook de pagamento ou ações administrativas
   */
  static async credit(
    userId: string,
    amount: number,
    description?: string,
    tx?: Prisma.TransactionClient
  ) {
    // 👉 Se já estiver em transação, usa ela
    if (tx) {
      return runWallet(creditInTx(tx, userId, amount, description))
    }

    // 👉 Caso contrário, abre transação
    return prisma.$transaction(async trx => {
      return runWallet(creditInTx(trx, userId, amount, description))
    })
  }

  /**
   * Débito de coins
   * - Usado por tickets, benefícios pagos, etc.
   */
  static async debit(
    userId: string,
    amount: number,
    description?: string,
    tx?: Prisma.TransactionClient
  ) {
    // Mesma validação de antes, antes de abrir qualquer transação.
    if (!Number.isInteger(amount) || amount <= 0) {
      throw legacyError(new InvalidWalletAmount({ amount }))
    }

    if (tx) {
      return runWallet(debitInTx(tx, userId, amount, description))
    }

    return prisma.$transaction(async trx => {
      return runWallet(debitInTx(trx, userId, amount, description))
    })
  }
}

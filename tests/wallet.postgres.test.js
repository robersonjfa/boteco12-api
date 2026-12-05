const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { after, test } = require('node:test')

if (process.env.B12_POSTGRES_INTEGRATION !== 'true') {
  throw new Error('B12_POSTGRES_INTEGRATION=true is required')
}

const { prisma } = require('../dist/lib/prisma')
const { WalletService } = require('../dist/services/wallet/wallet.service')
const { GetWalletService } = require('../dist/services/wallet/get-wallet.service')

/**
 * Carteira contra PostgreSQL real: concorrência sem saldo negativo, rollback
 * junto da transação do chamador e ledger 1:1 por operação.
 */

const PREFIX = `wallet-effect-${randomUUID()}`

async function createUser(balance) {
  const user = await prisma.user.create({
    data: {
      name: 'Wallet Effect',
      email: `${PREFIX}-${randomUUID()}@example.test`,
      password: 'unused-test-hash',
      wallet: { create: { balance } },
    },
  })
  return user.id
}

async function walletOf(userId) {
  return prisma.wallet.findUniqueOrThrow({ where: { userId } })
}

async function ledgerOf(userId) {
  const wallet = await walletOf(userId)
  return prisma.walletLedger.findMany({
    where: { walletId: wallet.id },
    orderBy: { createdAt: 'asc' },
  })
}

after(async () => {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: PREFIX } },
    select: { id: true },
  })
  const userIds = users.map(user => user.id)
  const wallets = await prisma.wallet.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  })
  const walletIds = wallets.map(wallet => wallet.id)

  await prisma.walletLedger.deleteMany({
    where: { walletId: { in: walletIds } },
  })
  await prisma.wallet.deleteMany({ where: { userId: { in: userIds } } })
  await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  await prisma.$disconnect()
})

test('debitos concorrentes nao deixam saldo negativo', async () => {
  const userId = await createUser(100)

  const results = await Promise.allSettled(
    Array.from({ length: 10 }, () =>
      WalletService.debit(userId, 30, 'debito concorrente')
    )
  )

  const fulfilled = results.filter(result => result.status === 'fulfilled')
  const rejected = results.filter(result => result.status === 'rejected')

  assert.equal(fulfilled.length, 3)
  assert.equal(rejected.length, 7)
  for (const result of rejected) {
    assert.equal(result.reason.code, 'insufficient_wallet_balance')
  }

  const wallet = await walletOf(userId)
  assert.equal(wallet.balance, 10)
  assert.ok(wallet.balance >= 0)

  const ledger = await ledgerOf(userId)
  assert.equal(ledger.length, 3)
  assert.ok(ledger.every(entry => entry.type === 'DEBIT' && entry.amount === 30))
})

test('credito no tx do chamador faz rollback junto quando o chamador falha', async () => {
  const userId = await createUser(0)

  await assert.rejects(
    prisma.$transaction(async tx => {
      await WalletService.credit(userId, 50, 'credito revertido', tx)
      throw new Error('falha do chamador')
    }),
    /falha do chamador/
  )

  const wallet = await walletOf(userId)
  assert.equal(wallet.balance, 0)
  assert.equal((await ledgerOf(userId)).length, 0)
})

test('debito no tx do chamador faz rollback junto quando o chamador falha', async () => {
  const userId = await createUser(100)

  await assert.rejects(
    prisma.$transaction(async tx => {
      await WalletService.debit(userId, 40, 'debito revertido', tx)
      throw new Error('falha do chamador')
    }),
    /falha do chamador/
  )

  const wallet = await walletOf(userId)
  assert.equal(wallet.balance, 100)
  assert.equal((await ledgerOf(userId)).length, 0)
})

test('saldo insuficiente nao altera saldo nem grava ledger', async () => {
  const userId = await createUser(25)

  await assert.rejects(
    WalletService.debit(userId, 100, 'sem saldo'),
    error => {
      assert.equal(error.statusCode, 400)
      assert.equal(error.code, 'insufficient_wallet_balance')
      assert.equal(error.message, 'Saldo de tampinhas insuficiente')
      assert.deepEqual(error.details, { required: 100, available: 25 })
      return true
    }
  )

  const wallet = await walletOf(userId)
  assert.equal(wallet.balance, 25)
  assert.equal((await ledgerOf(userId)).length, 0)
})

test('cada credito e debito grava exatamente um ledger', async () => {
  const userId = await createUser(0)

  await WalletService.credit(userId, 40, 'credito')
  await WalletService.debit(userId, 15, 'debito')

  const wallet = await walletOf(userId)
  assert.equal(wallet.balance, 25)

  const ledger = await ledgerOf(userId)
  assert.equal(ledger.length, 2)
  assert.ok(ledger.every(entry => entry.walletId === wallet.id))

  const credit = ledger.find(entry => entry.type === 'CREDIT')
  const debit = ledger.find(entry => entry.type === 'DEBIT')
  assert.equal(credit.amount, 40)
  assert.equal(credit.description, 'credito')
  assert.equal(debit.amount, 15)
  assert.equal(debit.description, 'debito')

  assert.deepEqual(await GetWalletService.execute(userId), {
    balance: 25,
    updatedAt: wallet.updatedAt.toISOString(),
  })
})

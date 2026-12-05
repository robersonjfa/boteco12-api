const assert = require('node:assert/strict')
const test = require('node:test')

const { WalletService } = require('../dist/services/wallet/wallet.service')
const { GetWalletService } = require('../dist/services/wallet/get-wallet.service')

function createTx({ conditionalUpdateCount }) {
  const calls = []
  const tx = {
    wallet: {
      findUnique: async () => ({ id: 'wallet-1', userId: 'user-1', balance: 10 }),
      updateMany: async args => {
        calls.push({ operation: 'wallet.updateMany', args })
        return { count: conditionalUpdateCount }
      },
    },
    walletLedger: {
      create: async args => {
        calls.push({ operation: 'walletLedger.create', args })
        return { id: 'ledger-1' }
      },
    },
  }
  return { tx, calls }
}

test('debito usa update condicional ao saldo e grava ledger somente depois', async () => {
  const { tx, calls } = createTx({ conditionalUpdateCount: 1 })

  await WalletService.debit('user-1', 10, 'Compra', tx)

  assert.deepEqual(calls.map(call => call.operation), [
    'wallet.updateMany',
    'walletLedger.create',
  ])
  assert.deepEqual(calls[0].args.where, {
    id: 'wallet-1',
    balance: { gte: 10 },
  })
  assert.deepEqual(calls[0].args.data, { balance: { decrement: 10 } })
})

test('debito concorrente perdido nao grava ledger nem deixa operacao prosseguir', async () => {
  const { tx, calls } = createTx({ conditionalUpdateCount: 0 })

  await assert.rejects(
    WalletService.debit('user-1', 10, 'Compra', tx),
    error => {
      assert.equal(error.statusCode, 400)
      assert.equal(error.code, 'insufficient_wallet_balance')
      assert.equal(error.message, 'Saldo de tampinhas insuficiente')
      assert.deepEqual(error.details, { required: 10, available: 10 })
      return true
    }
  )

  assert.deepEqual(calls.map(call => call.operation), ['wallet.updateMany'])
})

test('debito rejeita valores nao inteiros, negativos e zero', async () => {
  const { tx, calls } = createTx({ conditionalUpdateCount: 1 })

  for (const amount of [0, -1, 1.5, Number.NaN]) {
    await assert.rejects(
      WalletService.debit('user-1', amount, 'Compra', tx),
      error => {
        assert.equal(error.statusCode, 400)
        assert.equal(error.code, 'invalid_wallet_amount')
        assert.equal(error.message, 'Valor de débito inválido')
        assert.equal(error.details, undefined)
        return true
      }
    )
  }

  assert.deepEqual(calls, [])
})

test('debito com saldo insuficiente mantem o mesmo AppError e details', async () => {
  const calls = []
  const tx = {
    wallet: {
      findUnique: async () => ({ id: 'wallet-1', balance: 5 }),
      updateMany: async () => {
        calls.push('wallet.updateMany')
        return { count: 1 }
      },
    },
    walletLedger: {
      create: async () => {
        calls.push('walletLedger.create')
        return {}
      },
    },
  }

  await assert.rejects(
    WalletService.debit('user-1', 10, 'Compra', tx),
    error => {
      assert.equal(error.statusCode, 400)
      assert.equal(error.code, 'insufficient_wallet_balance')
      assert.equal(error.message, 'Saldo de tampinhas insuficiente')
      assert.deepEqual(error.details, { required: 10, available: 5 })
      return true
    }
  )

  // Carteira inexistente: available 0, como antes.
  const emptyTx = {
    wallet: { findUnique: async () => null },
    walletLedger: {
      create: async () => assert.fail('nao deve gravar ledger'),
    },
  }

  await assert.rejects(
    WalletService.debit('user-1', 10, 'Compra', emptyTx),
    error => {
      assert.deepEqual(error.details, { required: 10, available: 0 })
      return true
    }
  )

  assert.deepEqual(calls, [])
})

test('credito e debito com tx do chamador nao abrem transacao nova', async t => {
  const { prisma } = require('../dist/lib/prisma')
  const originalTransaction = prisma.$transaction
  t.after(() => {
    prisma.$transaction = originalTransaction
  })

  let transactions = 0
  prisma.$transaction = async () => {
    transactions += 1
    throw new Error('nao deveria abrir transacao nova')
  }

  const calls = []
  const tx = {
    wallet: {
      upsert: async () => ({ id: 'wallet-1', balance: 0 }),
      findUnique: async () => ({ id: 'wallet-1', balance: 100 }),
      update: async args => {
        calls.push(['wallet.update', args.data])
        return {}
      },
      updateMany: async args => {
        calls.push(['wallet.updateMany', args.data])
        return { count: 1 }
      },
    },
    walletLedger: {
      create: async args => {
        calls.push([
          'walletLedger.create',
          args.data.type,
          args.data.amount,
        ])
        return {}
      },
    },
  }

  await WalletService.credit('user-1', 25, 'Credito', tx)
  assert.deepEqual(calls, [
    ['walletLedger.create', 'CREDIT', 25],
    ['wallet.update', { balance: { increment: 25 } }],
  ])

  calls.length = 0
  await WalletService.debit('user-1', 10, 'Debito', tx)
  assert.deepEqual(calls, [
    ['wallet.updateMany', { balance: { decrement: 10 } }],
    ['walletLedger.create', 'DEBIT', 10],
  ])

  assert.equal(transactions, 0)
})

test('ledger fica 1:1 com cada credito e debito', async () => {
  const ledger = []
  const tx = {
    wallet: {
      upsert: async () => ({ id: 'wallet-1', balance: 0 }),
      findUnique: async () => ({ id: 'wallet-1', balance: 100 }),
      update: async () => ({}),
      updateMany: async () => ({ count: 1 }),
    },
    walletLedger: {
      create: async args => {
        ledger.push(args.data)
        return {}
      },
    },
  }

  await WalletService.credit('user-1', 40, 'Credito', tx)
  await WalletService.debit('user-1', 15, 'Debito', tx)

  assert.equal(ledger.length, 2)
  assert.deepEqual(
    ledger.map(entry => [entry.type, entry.amount, entry.description]),
    [
      ['CREDIT', 40, 'Credito'],
      ['DEBIT', 15, 'Debito'],
    ]
  )
  assert.ok(ledger.every(entry => entry.walletId === 'wallet-1'))
})

test('get-wallet devolve saldo 0 e ISO quando nao existe carteira', async t => {
  const { prisma } = require('../dist/lib/prisma')
  const original = prisma.wallet.findUnique
  t.after(() => {
    prisma.wallet.findUnique = original
  })

  prisma.wallet.findUnique = async () => null

  const result = await GetWalletService.execute('user-1')

  assert.equal(result.balance, 0)
  assert.equal(typeof result.updatedAt, 'string')
  assert.equal(Number.isNaN(Date.parse(result.updatedAt)), false)
})

test('get-wallet mapeia carteira existente e relanca o erro original', async t => {
  const { prisma } = require('../dist/lib/prisma')
  const original = prisma.wallet.findUnique
  t.after(() => {
    prisma.wallet.findUnique = original
  })

  prisma.wallet.findUnique = async () => ({
    balance: 42,
    updatedAt: new Date('2026-01-02T03:04:05.000Z'),
  })

  assert.deepEqual(await GetWalletService.execute('user-1'), {
    balance: 42,
    updatedAt: '2026-01-02T03:04:05.000Z',
  })

  const expected = new Error('database offline')
  prisma.wallet.findUnique = async () => {
    throw expected
  }

  await assert.rejects(
    GetWalletService.execute('user-1'),
    error => error === expected
  )
})

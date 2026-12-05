const assert = require('node:assert/strict')
const test = require('node:test')

const { Prisma } = require('@prisma/client')
const { AppError } = require('../dist/errors/AppError')
const { prisma } = require('../dist/lib/prisma')
const { MercadoPagoClient } = require('../dist/lib/mercado-pago.client')
const {
  CreatePaymentService,
} = require('../dist/services/payment/create-payment.service')
const {
  ProcessMercadoPagoWebhookService,
} = require('../dist/services/payment/process-mercado-pago-webhook.service')
const { WalletService } = require('../dist/services/wallet/wallet.service')
const {
  verifyMercadoPagoSignature,
} = require('../dist/middleware/mercado-pago-signature.middleware')

/**
 * Regressões da migração de pagamento para Effect.
 *
 * O contrato é o comportamento anterior: mesmos valores persistidos, mesmas
 * transições, mesma idempotência e os mesmos erros na borda — sem chamadas
 * extras ao Mercado Pago.
 */

function snapshot(t) {
  const originals = {
    token: process.env.MP_ACCESS_TOKEN,
    packageFind: prisma.paymentPackage.findUnique,
    userFind: prisma.user.findUnique,
    transaction: prisma.$transaction,
    createPreference: MercadoPagoClient.prototype.createPreference,
    getPayment: MercadoPagoClient.prototype.getPayment,
    credit: WalletService.credit,
  }

  t.after(() => {
    if (originals.token === undefined) delete process.env.MP_ACCESS_TOKEN
    else process.env.MP_ACCESS_TOKEN = originals.token
    prisma.paymentPackage.findUnique = originals.packageFind
    prisma.user.findUnique = originals.userFind
    prisma.$transaction = originals.transaction
    MercadoPagoClient.prototype.createPreference = originals.createPreference
    MercadoPagoClient.prototype.getPayment = originals.getPayment
    WalletService.credit = originals.credit
  })

  return originals
}

function mockCheckout({ pkg = null, user = null } = {}) {
  const sequence = []
  const created = []
  const updates = []

  prisma.paymentPackage.findUnique = async () => pkg
  prisma.user.findUnique = async () => user
  prisma.$transaction = async callback =>
    callback({
      payment: {
        create: async ({ data }) => {
          sequence.push('payment.create')
          created.push(data)
          return { ...data, externalPaymentId: null }
        },
        update: async ({ where, data }) => {
          sequence.push('payment.update')
          updates.push({ where, data })
          return data
        },
      },
      auditLog: {
        create: async ({ data }) => {
          sequence.push(`audit.${data.action}`)
          return {}
        },
      },
    })

  return { sequence, created, updates }
}

function mockPreference(result) {
  const calls = []
  MercadoPagoClient.prototype.createPreference = async (
    body,
    idempotencyKey
  ) => {
    calls.push({ body, idempotencyKey })
    return result
  }
  return calls
}

function walletPayment(overrides = {}) {
  return {
    id: 'payment-1',
    userId: 'user-1',
    purpose: 'WALLET_CREDIT',
    status: 'PENDING',
    amountCents: 1000,
    coinsAmount: 20,
    bonusCoins: 5,
    externalReference: 'f12_payment-1',
    processedAt: null,
    subscriptionPlan: null,
    ...overrides,
  }
}

function approvedMpPayment(overrides = {}) {
  return {
    id: 654,
    status: 'approved',
    transaction_amount: 10,
    currency_id: 'BRL',
    external_reference: 'f12_payment-1',
    ...overrides,
  }
}

function p2002() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: ['provider', 'externalEventId'] },
  })
}

function mockWebhookTransaction(payment) {
  const events = new Set()
  const audits = []
  const updates = []

  const tx = {
    paymentWebhookEvent: {
      create: async ({ data }) => {
        if (events.has(data.externalEventId)) throw p2002()
        events.add(data.externalEventId)
      },
    },
    payment: {
      findUnique: async () => payment,
      update: async ({ data }) => {
        updates.push(data)
        Object.assign(payment, data)
        return data
      },
    },
    auditLog: {
      create: async ({ data }) => {
        audits.push(data)
        return {}
      },
    },
  }

  prisma.$transaction = async callback => callback(tx)

  return { tx, audits, updates }
}

function mockCredit() {
  const calls = []
  WalletService.credit = async (userId, amount, description, tx) => {
    calls.push({ userId, amount, description, tx })
  }
  return calls
}

test('checkout mantém valores, unit_price e ordem das escritas', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'APP-token'

  const packages = [
    { amountCents: 1000, coinsAmount: 20, bonusCoins: 0 },
    { amountCents: 1999, coinsAmount: 20, bonusCoins: 3 },
    { amountCents: 999, coinsAmount: 10, bonusCoins: 1 },
    { amountCents: 1234, coinsAmount: 12, bonusCoins: 0 },
  ]

  for (const [index, pkg] of packages.entries()) {
    const fullPackage = {
      id: `coins_${pkg.amountCents}`,
      label: 'Pacote de fichas',
      isActive: true,
      ...pkg,
    }
    const { sequence, created, updates } = mockCheckout({
      pkg: fullPackage,
      user: {
        id: 'user-1',
        name: 'Jogador',
        email: 'jogador@example.com',
      },
    })
    const preferenceCalls = mockPreference({
      id: `preference-${index}`,
      init_point: 'https://mercadopago.example/checkout',
    })

    const result = await CreatePaymentService.execute({
      userId: 'user-1',
      packageId: fullPackage.id,
      method: 'PIX',
    })

    assert.deepEqual(sequence, [
      'payment.create',
      'audit.PAYMENT_CREATED',
      'payment.update',
      'audit.PAYMENT_CHECKOUT_CREATED',
    ])

    assert.equal(created.length, 1)
    assert.equal(created[0].amountCents, pkg.amountCents)
    assert.equal(created[0].coinsAmount, pkg.coinsAmount)
    assert.equal(created[0].bonusCoins, pkg.bonusCoins)
    assert.equal(created[0].status, 'PENDING')
    assert.equal(created[0].provider, 'MERCADO_PAGO')
    assert.equal(created[0].purpose, 'WALLET_CREDIT')
    assert.equal(created[0].method, 'PIX')
    assert.equal(created[0].packageId, fullPackage.id)
    assert.equal(
      created[0].externalReference,
      `f12_${created[0].id}`
    )

    assert.equal(preferenceCalls.length, 1)
    const payload = preferenceCalls[0].body
    assert.equal(payload.items[0].unit_price, pkg.amountCents / 100)
    assert.equal(
      Math.round(payload.items[0].unit_price * 100),
      pkg.amountCents
    )
    assert.equal(payload.items[0].currency_id, 'BRL')
    assert.equal(
      payload.items[0].description,
      `${pkg.coinsAmount + pkg.bonusCoins} tampinhas Boteco12`
    )
    assert.equal(payload.external_reference, created[0].externalReference)
    assert.equal(payload.payer.email, 'jogador@example.com')
    assert.equal(payload.payer.name, 'Jogador')
    assert.equal(payload.metadata.payment_id, created[0].id)
    assert.equal(payload.metadata.user_id, 'user-1')
    assert.equal(payload.metadata.package_id, fullPackage.id)
    assert.equal(preferenceCalls[0].idempotencyKey, created[0].id)

    assert.equal(updates.length, 1)
    assert.equal(
      updates[0].data.externalPreferenceId,
      `preference-${index}`
    )
    assert.equal(
      updates[0].data.checkoutUrl,
      'https://mercadopago.example/checkout'
    )

    assert.equal(result.checkoutUrl, 'https://mercadopago.example/checkout')
    assert.equal(result.preferenceId, `preference-${index}`)
    assert.equal(result.status, 'PENDING')
    assert.equal(result.externalPaymentId, null)
  }
})

test('falhas de domínio do checkout viram os mesmos AppError', async t => {
  snapshot(t)

  async function expectAppError(promise, expected) {
    await assert.rejects(promise, error => {
      assert.ok(error instanceof AppError, 'esperava AppError')
      assert.equal(error.statusCode, expected.statusCode)
      assert.equal(error.code, expected.code)
      assert.equal(error.message, expected.message)
      assert.equal(error.details, undefined)
      return true
    })
  }

  const user = { id: 'user-1', name: 'Jogador', email: 'jogador@example.com' }
  const pkg = {
    id: 'coins_20',
    label: '20 fichas',
    isActive: true,
    amountCents: 1000,
    coinsAmount: 20,
    bonusCoins: 0,
  }
  const params = { userId: 'user-1', packageId: 'coins_20', method: 'PIX' }

  delete process.env.MP_ACCESS_TOKEN
  await expectAppError(CreatePaymentService.execute(params), {
    statusCode: 500,
    code: 'mp_access_token_missing',
    message: 'Checkout indisponível no momento',
  })

  process.env.MP_ACCESS_TOKEN = 'APP-token'
  mockCheckout({ pkg: null, user })
  await expectAppError(CreatePaymentService.execute(params), {
    statusCode: 400,
    code: 'invalid_payment_package',
    message: 'Pacote inválido ou indisponível',
  })

  mockCheckout({ pkg: { ...pkg, isActive: false }, user })
  await expectAppError(CreatePaymentService.execute(params), {
    statusCode: 400,
    code: 'invalid_payment_package',
    message: 'Pacote inválido ou indisponível',
  })

  mockCheckout({ pkg, user: null })
  await expectAppError(CreatePaymentService.execute(params), {
    statusCode: 404,
    code: 'user_not_found',
    message: 'Usuário não encontrado',
  })

  mockCheckout({ pkg, user })
  mockPreference({ id: 'preference-sem-url' })
  await expectAppError(CreatePaymentService.execute(params), {
    statusCode: 500,
    code: 'mp_checkout_url_missing',
    message: 'Mercado Pago não retornou uma URL de checkout',
  })
})

test('falha do Mercado Pago no checkout é relançada igual e sem retry extra', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'APP-token'
  mockCheckout({
    pkg: {
      id: 'coins_20',
      label: '20 fichas',
      isActive: true,
      amountCents: 1000,
      coinsAmount: 20,
      bonusCoins: 0,
    },
    user: { id: 'user-1', name: 'Jogador', email: 'jogador@example.com' },
  })

  const expected = new Error('mercadopago unavailable')
  expected.code = 'ECONNRESET'
  let calls = 0
  MercadoPagoClient.prototype.createPreference = async () => {
    calls += 1
    throw expected
  }

  await assert.rejects(
    CreatePaymentService.execute({
      userId: 'user-1',
      packageId: 'coins_20',
      method: 'CARD',
    }),
    error => error === expected
  )

  assert.equal(calls, 1)
})

test('falha de persistência do checkout relança o erro original', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'APP-token'
  mockCheckout({
    pkg: {
      id: 'coins_20',
      label: '20 fichas',
      isActive: true,
      amountCents: 1000,
      coinsAmount: 20,
      bonusCoins: 0,
    },
    user: { id: 'user-1', name: 'Jogador', email: 'jogador@example.com' },
  })

  const expected = new Error('database offline')
  prisma.$transaction = async () => {
    throw expected
  }

  await assert.rejects(
    CreatePaymentService.execute({
      userId: 'user-1',
      packageId: 'coins_20',
      method: 'PIX',
    }),
    error => error === expected
  )
})

test('webhook duplicado não credita duas vezes', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  const payment = walletPayment()
  const { audits, updates } = mockWebhookTransaction(payment)
  const credits = mockCredit()

  let getPaymentCalls = 0
  MercadoPagoClient.prototype.getPayment = async () => {
    getPaymentCalls += 1
    return approvedMpPayment()
  }

  await ProcessMercadoPagoWebhookService.execute({
    id: 987,
    type: 'payment',
    data: { id: 654 },
  })

  assert.equal(credits.length, 1)
  assert.equal(credits[0].amount, 25)
  assert.equal(updates.length, 1)
  assert.equal(updates[0].status, 'APPROVED')
  assert.equal(updates[0].isCredited, true)

  // Mesmo evento entregue de novo: P2002 no registro do evento encerra sem
  // creditar de novo.
  await ProcessMercadoPagoWebhookService.execute({
    id: 987,
    type: 'payment',
    data: { id: 654 },
  })

  assert.equal(getPaymentCalls, 2, 'uma consulta ao MP por entrega')
  assert.equal(credits.length, 1)
  assert.equal(updates.length, 1)
  assert.equal(
    audits.filter(a => a.action === 'PAYMENT_APPROVED_AND_CREDITED').length,
    1
  )
})

test('webhook de pagamento já processado não credita de novo', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  const payment = walletPayment()
  const { audits, updates } = mockWebhookTransaction(payment)
  const credits = mockCredit()

  MercadoPagoClient.prototype.getPayment = async () =>
    approvedMpPayment()

  await ProcessMercadoPagoWebhookService.execute({
    id: 987,
    type: 'payment',
    data: { id: 654 },
  })

  // Outra entrega, novo id de evento, mesmo pagamento já concluído.
  await ProcessMercadoPagoWebhookService.execute({
    id: 988,
    type: 'payment',
    data: { id: 654 },
  })

  assert.equal(credits.length, 1)
  assert.equal(updates.length, 1)
  assert.equal(
    audits.filter(a => a.action === 'PAYMENT_WEBHOOK_ALREADY_PROCESSED')
      .length,
    1
  )
})

test('webhook não aprovado mantém a mesma transição de status', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  const payment = walletPayment()
  const { audits, updates } = mockWebhookTransaction(payment)
  const credits = mockCredit()

  MercadoPagoClient.prototype.getPayment = async () =>
    approvedMpPayment({ status: 'rejected' })

  await ProcessMercadoPagoWebhookService.execute({
    id: 987,
    type: 'payment',
    data: { id: 654 },
  })

  assert.equal(credits.length, 0)
  assert.equal(updates.length, 1)
  assert.equal(updates[0].status, 'REJECTED')
  assert.equal(updates[0].externalPaymentId, '654')
  assert.equal(
    audits.filter(
      a => a.action === 'PAYMENT_STATUS_UPDATED_FROM_WEBHOOK'
    ).length,
    1
  )
})

test('webhook com valor divergente não credita', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  const payment = walletPayment()
  const { audits, updates } = mockWebhookTransaction(payment)
  const credits = mockCredit()

  MercadoPagoClient.prototype.getPayment = async () =>
    approvedMpPayment({ transaction_amount: 9.99 })

  await ProcessMercadoPagoWebhookService.execute({
    id: 987,
    type: 'payment',
    data: { id: 654 },
  })

  assert.equal(credits.length, 0)
  assert.equal(updates.length, 0)
  const failure = audits.find(
    a => a.action === 'PAYMENT_WEBHOOK_VALIDATION_FAILED'
  )
  assert.equal(failure.metadata.reason, 'amount_mismatch')
  assert.equal(failure.metadata.expectedAmountCents, 1000)
  assert.equal(failure.metadata.receivedAmount, 9.99)
})

test('falha do Mercado Pago no webhook é relançada igual e sem retry extra', async t => {
  snapshot(t)
  process.env.MP_ACCESS_TOKEN = 'TEST-token'

  const expected = new Error('mercadopago unavailable')
  expected.code = 'ECONNRESET'
  let calls = 0
  MercadoPagoClient.prototype.getPayment = async () => {
    calls += 1
    throw expected
  }
  let transactions = 0
  prisma.$transaction = async () => {
    transactions += 1
  }

  await assert.rejects(
    ProcessMercadoPagoWebhookService.execute({
      id: 987,
      type: 'payment',
      data: { id: 654 },
    }),
    error => error === expected
  )

  assert.equal(calls, 1)
  assert.equal(transactions, 0)
})

test('webhook sem token e pagamento sem plano mantêm os mesmos Error', async t => {
  snapshot(t)

  delete process.env.MP_ACCESS_TOKEN
  await assert.rejects(
    ProcessMercadoPagoWebhookService.execute({
      id: 987,
      type: 'payment',
      data: { id: 654 },
    }),
    error => {
      assert.equal(error instanceof AppError, false)
      assert.equal(error.message, 'MP_ACCESS_TOKEN nao configurado')
      return true
    }
  )

  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  const payment = walletPayment({
    purpose: 'SUBSCRIPTION',
    subscriptionPlan: null,
  })
  const { updates } = mockWebhookTransaction(payment)
  const credits = mockCredit()
  MercadoPagoClient.prototype.getPayment = async () =>
    approvedMpPayment()

  await assert.rejects(
    ProcessMercadoPagoWebhookService.execute({
      id: 987,
      type: 'payment',
      data: { id: 654 },
    }),
    error => {
      assert.equal(error instanceof AppError, false)
      assert.equal(
        error.message,
        'Pagamento payment-1 sem plano de assinatura'
      )
      return true
    }
  )

  assert.equal(credits.length, 0)
  assert.equal(updates.length, 0)
})

test('webhook com assinatura inválida continua rejeitado e não processa', async t => {
  const originalSecret = process.env.MP_WEBHOOK_SECRET
  const originalExecute = ProcessMercadoPagoWebhookService.execute

  t.after(() => {
    if (originalSecret === undefined) delete process.env.MP_WEBHOOK_SECRET
    else process.env.MP_WEBHOOK_SECRET = originalSecret
    ProcessMercadoPagoWebhookService.execute = originalExecute
  })

  process.env.MP_WEBHOOK_SECRET = 'configured-secret'

  let executed = 0
  ProcessMercadoPagoWebhookService.execute = async () => {
    executed += 1
  }

  const res = {
    statusCode: null,
    payload: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.payload = payload
      return this
    },
  }

  const requestId = 'invalid-request'
  const dataId = '167479197655'
  const timestamp = String(Math.floor(Date.now() / 1000))

  let reached = false
  verifyMercadoPagoSignature(
    {
      headers: {
        'x-request-id': requestId,
        'x-signature': `ts=${timestamp},v1=${'0'.repeat(64)}`,
      },
      query: { 'data.id': dataId },
      body: { type: 'payment', data: { id: dataId } },
    },
    res,
    () => {
      reached = true
    }
  )

  assert.equal(reached, false)
  assert.equal(res.statusCode, 401)
  assert.deepEqual(res.payload, { error: 'invalid_signature' })
  assert.equal(executed, 0)
})

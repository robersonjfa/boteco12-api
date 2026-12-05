const assert = require('node:assert/strict')
const http = require('node:http')
const test = require('node:test')

const { AppError } = require('../dist/errors/AppError')
const { MercadoPagoClient } = require('../dist/lib/mercado-pago.client')
const {
  makeEmailSender,
  runEmailSender,
} = require('../dist/lib/effect/email.service')

function listen(handler) {
  return new Promise(resolve => {
    const server = http.createServer(handler)
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

function baseUrl(server) {
  return `http://127.0.0.1:${server.address().port}`
}

test('repete falhas transitorias mantendo a chave de idempotencia', async t => {
  const originalBaseUrl = process.env.MP_API_BASE_URL
  const requests = []

  const server = await listen((req, res) => {
    requests.push({
      method: req.method,
      url: req.url,
      idempotencyKey: req.headers['x-idempotency-key'],
    })

    if (requests.length < 2) {
      res.writeHead(500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ message: 'temporary' }))
      return
    }

    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ id: 'preference-1' }))
  })

  t.after(() => {
    process.env.MP_API_BASE_URL = originalBaseUrl
    server.close()
  })

  process.env.MP_API_BASE_URL = baseUrl(server)

  const preference = await new MercadoPagoClient('TEST-token').createPreference(
    { items: [] },
    'idem-1'
  )

  assert.equal(preference.id, 'preference-1')
  assert.equal(requests.length, 2)
  assert.equal(
    requests.every(request => request.idempotencyKey === 'idem-1'),
    true
  )
})

test('nao repete erros 4xx e propaga o erro original', async t => {
  const originalBaseUrl = process.env.MP_API_BASE_URL
  let attempts = 0

  const server = await listen((_req, res) => {
    attempts += 1
    res.writeHead(400, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ message: 'bad request' }))
  })

  t.after(() => {
    process.env.MP_API_BASE_URL = originalBaseUrl
    server.close()
  })

  process.env.MP_API_BASE_URL = baseUrl(server)

  await assert.rejects(
    () => new MercadoPagoClient('TEST-token').getPayment('123'),
    error => {
      assert.equal(error.name, 'AxiosError')
      assert.equal(error.response?.status, 400)
      return true
    }
  )
  assert.equal(attempts, 1)
})

test('mantem a validacao local de paymentId antes do HTTP', async () => {
  await assert.rejects(
    () => new MercadoPagoClient('TEST-token').getPayment('not-a-number'),
    error =>
      error instanceof AppError &&
      error.code === 'invalid_payment_id'
  )
})

test('servico de email devolve o erro original do provedor', async () => {
  const original = new Error('smtp down')
  const sender = makeEmailSender('smtp', async () => {
    throw original
  })

  await assert.rejects(
    () =>
      runEmailSender(sender, {
        to: 'user@example.com',
        subject: 'Assunto',
        html: '<p>Oi</p>',
        text: 'Oi',
      }),
    error => error === original
  )
})

test('servico de email resolve quando o provedor aceita', async () => {
  const sender = makeEmailSender('smtp', async () => undefined)

  await runEmailSender(sender, {
    to: 'user@example.com',
    subject: 'Assunto',
    html: '<p>Oi</p>',
    text: 'Oi',
  })
})

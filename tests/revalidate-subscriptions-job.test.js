const assert = require('node:assert/strict')
const http = require('node:http')
const test = require('node:test')

const { prisma } = require('../dist/lib/prisma')
const {
  RevalidateActiveSubscriptionsService,
} = require('../dist/services/subscription/revalidate-active-subscriptions.service')

function listen(handler) {
  return new Promise(resolve => {
    const server = http.createServer(handler)
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

test('revalida assinaturas no MP e isola falha pontual', async t => {
  const originalToken = process.env.MP_ACCESS_TOKEN
  const originalBaseUrl = process.env.MP_API_BASE_URL
  const originalUpdateMany = prisma.subscription.updateMany
  const originalFindMany = prisma.subscription.findMany
  const originalUpdate = prisma.subscription.update

  const server = await listen((req, res) => {
    const subscriptionId = req.url?.split('/').pop()
    res.setHeader('content-type', 'application/json')

    if (subscriptionId === '111') {
      res.writeHead(200)
      res.end(
        JSON.stringify({
          status: 'cancelled',
          end_date: '2026-09-01T00:00:00.000Z',
        })
      )
      return
    }

    res.writeHead(400)
    res.end(JSON.stringify({ message: 'invalid preapproval' }))
  })

  t.after(() => {
    if (originalToken == null) delete process.env.MP_ACCESS_TOKEN
    else process.env.MP_ACCESS_TOKEN = originalToken
    if (originalBaseUrl == null) delete process.env.MP_API_BASE_URL
    else process.env.MP_API_BASE_URL = originalBaseUrl
    prisma.subscription.updateMany = originalUpdateMany
    prisma.subscription.findMany = originalFindMany
    prisma.subscription.update = originalUpdate
    server.close()
  })

  process.env.MP_ACCESS_TOKEN = 'TEST-token'
  process.env.MP_API_BASE_URL = `http://127.0.0.1:${server.address().port}`

  prisma.subscription.updateMany = async () => ({ count: 0 })
  prisma.subscription.findMany = async () => [
    {
      id: 'sub-1',
      status: 'ACTIVE',
      externalSubscriptionId: '111',
      endAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
      id: 'sub-2',
      status: 'ACTIVE',
      externalSubscriptionId: '222',
      endAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  ]

  const updates = []
  prisma.subscription.update = async input => {
    updates.push(input)
    return input.data
  }

  const result = await RevalidateActiveSubscriptionsService.execute(
    new Date('2026-08-30T12:00:00.000Z')
  )

  assert.deepEqual(result, {
    expiredFixedTerm: 0,
    revalidatedExternal: 2,
    updatedExternal: 1,
    failedExternal: 1,
  })
  assert.equal(updates.length, 1)
  assert.equal(updates[0].where.id, 'sub-1')
  assert.equal(updates[0].data.status, 'CANCELLED')
  assert.deepEqual(
    updates[0].data.endAt,
    new Date('2026-09-01T00:00:00.000Z')
  )
})

test('erro de banco continua rejeitando o job com o erro original', async t => {
  const originalUpdateMany = prisma.subscription.updateMany
  t.after(() => {
    prisma.subscription.updateMany = originalUpdateMany
  })

  const original = new Error('database down')
  prisma.subscription.updateMany = async () => {
    throw original
  }

  await assert.rejects(
    () => RevalidateActiveSubscriptionsService.execute(),
    error => error === original
  )
})

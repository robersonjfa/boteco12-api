const assert = require('node:assert/strict')
const test = require('node:test')
const { ConfigProvider, Effect, Layer } = require('effect')

const {
  AppConfig,
  AppConfigLive,
  LogConfigLive,
  loadAppConfig,
  loadLogConfig,
} = require('../dist/lib/effect/config')
const {
  AppLogger,
  AppLoggerLive,
} = require('../dist/lib/effect/app-logger')
const { loadBullmqConfig } = require('../dist/jobs/config')

test('config de boot preserva mensagens, defaults e origens de CORS', () => {
  assert.throws(
    () => loadAppConfig({}),
    /SESSION_SECRET nao configurado no ambiente/
  )
  assert.throws(
    () => loadAppConfig({ SESSION_SECRET: 'synthetic' }),
    /REDIS_URL nao configurado para sessoes compartilhadas/
  )

  const config = loadAppConfig({
    SESSION_SECRET: 'synthetic',
    REDIS_URL: 'redis://localhost:6379/0',
    CORS_ALLOWED_ORIGINS: ' https://a.example ,, https://b.example ,',
    NODE_ENV: 'production',
    PORT: '4000',
  })

  assert.equal(config.isProduction, true)
  assert.equal(config.port, 4000)
  assert.deepEqual(config.allowedOrigins, [
    'https://a.example',
    'https://b.example',
  ])

  const fallback = loadAppConfig({
    SESSION_SECRET: 'synthetic',
    REDIS_URL: 'redis://localhost:6379/0',
    FRONTEND_ORIGIN: 'https://frontend.example',
  })
  assert.deepEqual(fallback.allowedOrigins, ['https://frontend.example'])
  assert.equal(fallback.port, 3001)
  assert.equal(fallback.isProduction, false)

  // Mesma semântica do antigo `Number(process.env.PORT ?? 3001)`.
  const emptyPort = loadAppConfig({
    SESSION_SECRET: 'synthetic',
    REDIS_URL: 'redis://localhost:6379/0',
    PORT: '',
  })
  assert.equal(emptyPort.port, 0)
})

test('config do logger preserva defaults de NODE_ENV e LOG_LEVEL', () => {
  assert.deepEqual(loadLogConfig({}), {
    isProduction: false,
    level: 'debug',
  })
  assert.deepEqual(loadLogConfig({ NODE_ENV: 'production' }), {
    isProduction: true,
    level: 'info',
  })
  assert.deepEqual(
    loadLogConfig({ NODE_ENV: 'production', LOG_LEVEL: 'warn' }),
    { isProduction: true, level: 'warn' }
  )
})

test('layers expõem AppConfig e AppLogger via ConfigProvider', async () => {
  const provider = ConfigProvider.fromMap(
    new Map([
      ['SESSION_SECRET', 'synthetic'],
      ['REDIS_URL', 'redis://localhost:6379/0'],
      ['NODE_ENV', 'production'],
      ['LOG_LEVEL', 'warn'],
    ])
  )

  const Live = Layer.merge(
    AppConfigLive,
    Layer.provide(AppLoggerLive, LogConfigLive)
  ).pipe(Layer.provide(Layer.setConfigProvider(provider)))

  const program = Effect.gen(function* () {
    const config = yield* AppConfig
    const logger = yield* AppLogger
    return {
      port: config.port,
      redisUrl: config.redisUrl,
      level: logger.level,
    }
  })

  const result = await Effect.runPromise(Effect.provide(program, Live))
  assert.deepEqual(result, {
    port: 3001,
    redisUrl: 'redis://localhost:6379/0',
    level: 'warn',
  })
})

test('config BullMQ continua sendo lida do ambiente e validada', () => {
  assert.throws(() => loadBullmqConfig({}), /REDIS_URL/)

  const config = loadBullmqConfig({
    REDIS_URL: 'redis://localhost:6379/0',
    BULLMQ_WORKER_CONCURRENCY: '3',
    BULLMQ_REGISTER_SCHEDULES: 'false',
  })
  assert.equal(config.BULLMQ_PREFIX, 'boteco12')
  assert.equal(config.BULLMQ_WORKER_CONCURRENCY, 3)
  assert.equal(config.BULLMQ_REGISTER_SCHEDULES, false)
  assert.equal(config.WORKER_HEALTH_PORT, 3002)
})

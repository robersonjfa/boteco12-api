import { Config, Effect, Option } from 'effect'
import { z } from 'zod'

import { providerFromEnv } from '../lib/effect/config'

const boolFromEnv = z.preprocess(value => {
  if (typeof value === 'boolean') return value
  if (typeof value !== 'string') return value
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off', ''].includes(normalized)) return false
  return value
}, z.boolean())

const bullmqEnvSchema = z.object({
  REDIS_URL: z.string().min(1, 'REDIS_URL is required for the BullMQ worker'),
  BULLMQ_PREFIX: z.string().min(1).default('boteco12'),
  BULLMQ_WORKER_CONCURRENCY: z.coerce.number().int().positive().default(1),
  BULLMQ_REGISTER_SCHEDULES: boolFromEnv.default(true),
  WORKER_HEALTH_PORT: z.coerce.number().int().positive().default(3002),
})

export type BullmqConfig = z.infer<typeof bullmqEnvSchema>

/**
 * Leitura bruta via `Config` do Effect; a validação continua no Zod acima para
 * preservar exatamente as regras e mensagens já usadas pelo worker.
 */
const rawBullmqConfig = Config.all({
  REDIS_URL: Config.string('REDIS_URL').pipe(Config.option),
  BULLMQ_PREFIX: Config.string('BULLMQ_PREFIX').pipe(Config.option),
  BULLMQ_WORKER_CONCURRENCY: Config.string(
    'BULLMQ_WORKER_CONCURRENCY'
  ).pipe(Config.option),
  BULLMQ_REGISTER_SCHEDULES: Config.string(
    'BULLMQ_REGISTER_SCHEDULES'
  ).pipe(Config.option),
  WORKER_HEALTH_PORT: Config.string('WORKER_HEALTH_PORT').pipe(
    Config.option
  ),
})

export function loadBullmqConfig(
  env: NodeJS.ProcessEnv = process.env
): BullmqConfig {
  const raw = Effect.runSync(
    rawBullmqConfig.pipe(Effect.withConfigProvider(providerFromEnv(env)))
  )

  const parsed = bullmqEnvSchema.safeParse({
    REDIS_URL: Option.getOrUndefined(raw.REDIS_URL),
    BULLMQ_PREFIX: Option.getOrElse(raw.BULLMQ_PREFIX, () => 'boteco12'),
    BULLMQ_WORKER_CONCURRENCY: Option.getOrElse(
      raw.BULLMQ_WORKER_CONCURRENCY,
      () => '1'
    ),
    BULLMQ_REGISTER_SCHEDULES: Option.getOrElse(
      raw.BULLMQ_REGISTER_SCHEDULES,
      () => 'true'
    ),
    WORKER_HEALTH_PORT: Option.getOrElse(
      raw.WORKER_HEALTH_PORT,
      () => '3002'
    ),
  })

  if (!parsed.success) {
    const message = parsed.error.issues
      .map(issue => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid BullMQ configuration: ${message}`)
  }

  return parsed.data
}

/** Safe summary for logs — never includes credentials. */
export function summarizeRedisUrl(redisUrl: string): {
  protocol: string
  host: string
  port: string
  db: string
  hasAuth: boolean
} {
  try {
    const url = new URL(redisUrl)
    return {
      protocol: url.protocol.replace(':', ''),
      host: url.hostname || 'unknown',
      port: url.port || (url.protocol === 'rediss:' ? '6380' : '6379'),
      db: url.pathname.replace(/^\//, '') || '0',
      hasAuth: Boolean(url.password || url.username),
    }
  } catch {
    return {
      protocol: 'unknown',
      host: 'invalid',
      port: 'unknown',
      db: 'unknown',
      hasAuth: false,
    }
  }
}

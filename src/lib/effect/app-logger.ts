import { Context, Effect, Layer } from 'effect'
import pino from 'pino'

import { LogConfig, LogConfigShape } from './config'

/**
 * Criação do logger estruturado (pino) a partir de uma config já resolvida.
 *
 * - Em produção: JSON puro, ideal para coletor (Loki, Datadog, etc.).
 * - Em dev: pretty-print com cores se `pino-pretty` estiver disponível.
 *
 * Uso:
 *   logger.info({ userId }, 'login realizado')
 *   logger.error({ err }, 'falha ao processar webhook')
 */
export function createAppLogger(config: LogConfigShape): pino.Logger {
  return pino({
    level: config.level,
    // Não loga PII por padrão.
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers.x-signature',
        'req.headers.set-cookie',
        'req.body.password',
        'req.body.newPassword',
        'req.body.token',
        'authorization',
        '*.authorization',
        'password',
        '*.password',
        'token',
        '*.token',
        'cpf',
        '*.cpf',
        'email',
        '*.email',
        'phone',
        '*.phone',
        'to',
        '*.to',
        'signature',
        '*.signature',
        'cookie',
        '*.cookie',
        'REDIS_URL',
        'redisUrl',
        '*.redisUrl',
        // ioredis inclui a senha em err.command.args quando AUTH falha.
        'err.command.args',
        'err.command.password',
        'err.options.password',
        'err.cause.command.args',
      ],
      censor: '[redacted]',
    },
    // Em dev: pretty se disponível
    ...(config.isProduction
      ? {}
      : {
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'HH:MM:ss.l',
              ignore: 'pid,hostname',
            },
          },
        }),
  })
}

/**
 * Serviço de logger para os próximos itens da migração. O export legado
 * `logger` de `lib/logger` continua existindo e aponta para a mesma fábrica.
 */
export class AppLogger extends Context.Tag('AppLogger')<
  AppLogger,
  pino.Logger
>() {}

export const AppLoggerLive: Layer.Layer<AppLogger, never, LogConfig> =
  Layer.effect(
    AppLogger,
    Effect.map(LogConfig, createAppLogger)
  )

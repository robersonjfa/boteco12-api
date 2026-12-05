import {
  Config,
  ConfigError,
  ConfigProvider,
  Context,
  Data,
  Effect,
  Either,
  Layer,
  Option,
} from 'effect'

/**
 * Configuração carregada via `Config` do Effect (v3).
 *
 * Este módulo é o primeiro passo da migração incremental: o acesso ao
 * ambiente passa a ser feito por um `ConfigProvider`, o que permite trocar a
 * origem dos valores (process.env, arquivo, teste) sem mudar o código de
 * consumo. A validação de negócio continua em Zod onde já existia.
 *
 * Os carregadores síncronos (`loadAppConfig`, `loadLogConfig`) mantêm as
 * mesmas mensagens e defaults do código anterior, para que o boot da API e do
 * worker não mude de comportamento.
 */

/** Provider de configuração construído a partir de um `ProcessEnv`. */
export function providerFromEnv(
  env: NodeJS.ProcessEnv = process.env
): ConfigProvider.ConfigProvider {
  const entries: Array<[string, string]> = []
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === 'string') entries.push([key, value])
  }
  return ConfigProvider.fromMap(new Map(entries))
}

/* -------------------------------------------------------------------------- */
/* Log config                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Config mínima do logger, separada da config da aplicação para que
 * `lib/logger` possa ser importado (inclusive em testes e scripts) sem exigir
 * SESSION_SECRET, REDIS_URL ou DATABASE_URL.
 */
export type LogConfigShape = {
  readonly level: string
  readonly isProduction: boolean
}

export class LogConfig extends Context.Tag('LogConfig')<
  LogConfig,
  LogConfigShape
>() {}

const rawLogConfig = Config.all({
  nodeEnv: Config.string('NODE_ENV').pipe(Config.option),
  logLevel: Config.string('LOG_LEVEL').pipe(Config.option),
})

/** Config Effect equivalente ao antigo `process.env` lido em `lib/logger`. */
export const logConfig: Config.Config<LogConfigShape> = rawLogConfig.pipe(
  Config.map(({ nodeEnv, logLevel }) => {
    const environment = Option.getOrElse(nodeEnv, () => 'development')
    const isProduction = environment === 'production'
    return {
      isProduction,
      level: Option.getOrElse(logLevel, () =>
        isProduction ? 'info' : 'debug'
      ),
    }
  })
)

export const LogConfigLive = Layer.effect(LogConfig, logConfig)

export function loadLogConfig(
  env: NodeJS.ProcessEnv = process.env
): LogConfigShape {
  return Effect.runSync(
    logConfig.pipe(Effect.withConfigProvider(providerFromEnv(env)))
  )
}

/* -------------------------------------------------------------------------- */
/* Application config                                                          */
/* -------------------------------------------------------------------------- */

export type AppConfigShape = {
  readonly nodeEnv: string
  readonly isProduction: boolean
  readonly port: number
  readonly sessionSecret: string
  readonly redisUrl: string
  readonly allowedOrigins: Array<string>
}

export class AppConfig extends Context.Tag('AppConfig')<
  AppConfig,
  AppConfigShape
>() {}

export class AppConfigError extends Data.TaggedError('AppConfigError')<{
  readonly variable: string
  readonly message: string
}> {}

const rawAppConfig = Config.all({
  nodeEnv: Config.string('NODE_ENV').pipe(Config.option),
  port: Config.string('PORT').pipe(Config.option),
  sessionSecret: Config.string('SESSION_SECRET').pipe(Config.option),
  redisUrl: Config.string('REDIS_URL').pipe(Config.option),
  corsAllowedOrigins: Config.string('CORS_ALLOWED_ORIGINS').pipe(
    Config.option
  ),
  frontendOrigin: Config.string('FRONTEND_ORIGIN').pipe(Config.option),
})

type RawAppConfig = {
  readonly nodeEnv: Option.Option<string>
  readonly port: Option.Option<string>
  readonly sessionSecret: Option.Option<string>
  readonly redisUrl: Option.Option<string>
  readonly corsAllowedOrigins: Option.Option<string>
  readonly frontendOrigin: Option.Option<string>
}

function missing(variable: string, message: string): AppConfigError {
  return new AppConfigError({ variable, message })
}

/**
 * Normaliza os valores brutos do ambiente.
 *
 * Mantém as regras do boot anterior:
 * - SESSION_SECRET e REDIS_URL obrigatórios (string vazia conta como ausente);
 * - PORT convertido com `Number`, default 3001;
 * - origens de CORS vindas de CORS_ALLOWED_ORIGINS, senão FRONTEND_ORIGIN,
 *   separadas por vírgula, com trim e sem entradas vazias.
 */
export function buildAppConfig(
  raw: RawAppConfig
): Either.Either<AppConfigShape, AppConfigError> {
  const sessionSecret = Option.getOrUndefined(raw.sessionSecret)
  if (!sessionSecret) {
    return Either.left(
      missing(
        'SESSION_SECRET',
        'SESSION_SECRET nao configurado no ambiente'
      )
    )
  }

  const redisUrl = Option.getOrUndefined(raw.redisUrl)
  if (!redisUrl) {
    return Either.left(
      missing(
        'REDIS_URL',
        'REDIS_URL nao configurado para sessoes compartilhadas'
      )
    )
  }

  const nodeEnv = Option.getOrElse(raw.nodeEnv, () => 'development')
  const isProduction = nodeEnv === 'production'

  const origins =
    Option.getOrElse(raw.corsAllowedOrigins, () =>
      Option.getOrElse(raw.frontendOrigin, () => '')
    )
  const allowedOrigins = origins
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)

  const port = Number(Option.getOrElse(raw.port, () => '3001'))

  return Either.right({
    nodeEnv,
    isProduction,
    port,
    sessionSecret,
    redisUrl,
    allowedOrigins,
  })
}

const buildAppConfigEffect = (
  raw: RawAppConfig
): Effect.Effect<AppConfigShape, AppConfigError> => {
  const built = buildAppConfig(raw)
  return Either.isLeft(built)
    ? Effect.fail(built.left)
    : Effect.succeed(built.right)
}

export const AppConfigLive: Layer.Layer<
  AppConfig,
  ConfigError.ConfigError | AppConfigError
> =
  Layer.effect(
    AppConfig,
    rawAppConfig.pipe(Effect.flatMap(buildAppConfigEffect))
  )

/**
 * Versão síncrona usada no boot (`index.ts`), preservando as mensagens de erro
 * que o processo já lançava quando faltava configuração.
 */
export function loadAppConfig(
  env: NodeJS.ProcessEnv = process.env
): AppConfigShape {
  const result = Effect.runSync(
    rawAppConfig.pipe(
      Effect.flatMap(buildAppConfigEffect),
      Effect.either,
      Effect.withConfigProvider(providerFromEnv(env))
    )
  )

  if (Either.isLeft(result)) {
    throw new Error(result.left.message)
  }

  return result.right
}

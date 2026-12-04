import { createAppLogger } from './effect/app-logger'
import { loadLogConfig } from './effect/config'

/**
 * Logger estruturado da aplicação.
 *
 * A criação (pino, redaction, pretty em dev) vive em `lib/effect/app-logger` e
 * a configuração é lida via `Config` do Effect. Este export é o ponto de
 * entrada legado, mantido para não quebrar os módulos que já importam
 * `logger` daqui.
 *
 * Uso:
 *   logger.info({ userId }, 'login realizado')
 *   logger.error({ err }, 'falha ao processar webhook')
 */
export const logger = createAppLogger(loadLogConfig())

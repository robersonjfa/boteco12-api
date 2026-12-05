import axios, { AxiosInstance, isAxiosError } from 'axios'
import {
  Context,
  Data,
  Effect,
  Layer,
  Schedule,
} from 'effect'

/**
 * Serviço Effect para a API do Mercado Pago (v3).
 *
 * O cliente legado (`MercadoPagoClient`) continua expondo os mesmos métodos
 * assíncronos, mas agora delega para este serviço. Assim os consumidores não
 * mudam e o I/O externo ganha:
 *
 * - erros tipados com operação, status HTTP e indicação de retry;
 * - retry exponencial com jitter apenas em falhas transitórias
 *   (rede/timeout, 429 e 5xx), reutilizando a mesma chave de idempotência;
 * - `X-Idempotency-Key` centralizado para toda mutação;
 * - timeout de 15s por tentativa (mesmo valor do cliente anterior).
 */
/** Base URL do MP, respeitando override de sandbox/mock. */
export function mercadoPagoBaseUrl(
  env: NodeJS.ProcessEnv = process.env
): string {
  return (
    env.MP_API_BASE_URL?.replace(/\/+$/, '') ??
    'https://api.mercadopago.com'
  )
}

export class MercadoPagoError extends Data.TaggedError('MercadoPagoError')<{
  readonly operation: string
  readonly statusCode: number | null
  readonly retryable: boolean
  readonly cause: unknown
}> {}

export interface MercadoPagoServiceApi {
  readonly createPreference: (
    body: Record<string, unknown>,
    idempotencyKey: string
  ) => Effect.Effect<any, MercadoPagoError>
  readonly getPayment: (
    paymentId: string
  ) => Effect.Effect<any, MercadoPagoError>
  readonly refundPayment: (
    paymentId: string,
    amount: number | undefined,
    idempotencyKey: string
  ) => Effect.Effect<any, MercadoPagoError>
  readonly getSubscription: (
    subscriptionId: string
  ) => Effect.Effect<any, MercadoPagoError>
  readonly cancelSubscription: (
    subscriptionId: string,
    idempotencyKey: string
  ) => Effect.Effect<any, MercadoPagoError>
}

export class MercadoPagoService extends Context.Tag('MercadoPagoService')<
  MercadoPagoService,
  MercadoPagoServiceApi
>() {}

/** Uma retentativa (2 tentativas no total) com backoff exponencial. */
const retrySchedule = Schedule.exponential('200 millis').pipe(
  Schedule.jittered,
  Schedule.intersect(Schedule.recurs(1))
)

function classifyError(
  operation: string,
  cause: unknown
): MercadoPagoError {
  const statusCode = isAxiosError(cause)
    ? cause.response?.status ?? null
    : null

  // Sem resposta (rede/timeout), 429 e 5xx são transitórios; 4xx não.
  const retryable =
    statusCode === null || statusCode === 429 || statusCode >= 500

  return new MercadoPagoError({ operation, statusCode, retryable, cause })
}

function request<A>(
  http: AxiosInstance,
  operation: string,
  run: () => Promise<{ data: A }>
): Effect.Effect<A, MercadoPagoError> {
  return Effect.tryPromise({
    try: run,
    catch: cause => classifyError(operation, cause),
  }).pipe(
    Effect.map(response => response.data),
    Effect.retry({
      schedule: retrySchedule,
      while: error => error.retryable,
    })
  )
}

export function makeMercadoPagoService(options: {
  readonly accessToken: string
  readonly baseUrl: string
}): MercadoPagoServiceApi {
  const http = axios.create({
    baseURL: options.baseUrl,
    timeout: 15_000,
    headers: {
      Authorization: `Bearer ${options.accessToken}`,
      'Content-Type': 'application/json',
    },
  })

  return {
    createPreference: (body, idempotencyKey) =>
      request(http, 'createPreference', () =>
        http.post('/checkout/preferences', body, {
          headers: { 'X-Idempotency-Key': idempotencyKey },
        })
      ),

    getPayment: paymentId =>
      request(http, 'getPayment', () =>
        http.get(`/v1/payments/${paymentId}`)
      ),

    refundPayment: (paymentId, amount, idempotencyKey) =>
      request(http, 'refundPayment', () =>
        http.post(
          `/v1/payments/${paymentId}/refunds`,
          amount != null ? { amount } : {},
          { headers: { 'X-Idempotency-Key': idempotencyKey } }
        )
      ),

    getSubscription: subscriptionId =>
      request(http, 'getSubscription', () =>
        http.get(`/preapproval/${subscriptionId}`)
      ),

    cancelSubscription: (subscriptionId, idempotencyKey) =>
      request(http, 'cancelSubscription', () =>
        http.put(
          `/preapproval/${subscriptionId}`,
          { status: 'cancelled' },
          { headers: { 'X-Idempotency-Key': idempotencyKey } }
        )
      ),
  }
}

export const MercadoPagoServiceLive = (options: {
  readonly accessToken: string
  readonly baseUrl: string
}): Layer.Layer<MercadoPagoService> =>
  Layer.succeed(MercadoPagoService, makeMercadoPagoService(options))

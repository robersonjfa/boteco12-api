import { randomUUID } from 'crypto'
import { Cause, Effect, Exit, Option } from 'effect'
import { AppError } from '../errors/AppError'
import {
  MercadoPagoError,
  MercadoPagoService,
  MercadoPagoServiceApi,
  makeMercadoPagoService,
} from './effect/mercado-pago.service'

/**
 * Cliente HTTP para a API do Mercado Pago.
 *
 * A implementação Effect vive em `lib/effect/mercado-pago.service` (retry,
 * timeout e erros tipados). Esta classe continua sendo a borda assíncrona
 * usada pelos services Express, com os mesmos métodos e o mesmo erro
 * propagado: falhas do axios chegam ao chamador como antes, após as
 * tentativas seguras.
 *
 * Usa `MP_API_BASE_URL` (default: https://api.mercadopago.com) para
 * permitir uso em sandbox ou ambientes mockados sem mudar código.
 *
 * Toda mutação envia `X-Idempotency-Key` para garantir que retentativas
 * de rede não criem operações duplicadas no MP.
 */
function assertPaymentId(paymentId: string): string {
  if (!/^\d{1,32}$/.test(paymentId)) {
    throw AppError.badRequest('paymentId inválido', 'invalid_payment_id')
  }
  return paymentId
}

export class MercadoPagoClient {
  private readonly service: MercadoPagoServiceApi

  constructor(accessToken: string) {
    this.service = makeMercadoPagoService({
      accessToken,
      baseUrl:
        process.env.MP_API_BASE_URL?.replace(/\/+$/, '') ??
        'https://api.mercadopago.com',
    })
  }

  private async run<A>(
    effect: Effect.Effect<A, MercadoPagoError, MercadoPagoService>
  ): Promise<A> {
    const exit = await Effect.runPromiseExit(
      effect.pipe(Effect.provideService(MercadoPagoService, this.service))
    )

    if (Exit.isSuccess(exit)) return exit.value

    // Mantém o comportamento anterior: o chamador recebe o erro original.
    const failure = Cause.failureOption(exit.cause)
    if (Option.isSome(failure)) {
      if (failure.value instanceof MercadoPagoError) {
        throw failure.value.cause ?? failure.value
      }
      throw failure.value
    }

    throw Cause.squash(exit.cause)
  }

  // ----------------------------------------------------------------
  // Pagamentos
  // ----------------------------------------------------------------

  async createPreference(
    body: Record<string, unknown>,
    idempotencyKey: string = randomUUID()
  ) {
    return this.run(
      Effect.flatMap(MercadoPagoService, service =>
        service.createPreference(body, idempotencyKey)
      )
    )
  }

  async getPayment(paymentId: string) {
    const safePaymentId = assertPaymentId(paymentId)
    return this.run(
      Effect.flatMap(MercadoPagoService, service =>
        service.getPayment(safePaymentId)
      )
    )
  }

  /**
   * Reembolso total ou parcial. `amount` em reais (number).
   * Se omitido, faz reembolso total.
   * Documentação: https://www.mercadopago.com.br/developers/pt/reference/chargebacks/_payments_id_refunds/post
   */
  async refundPayment(paymentId: string, amount?: number) {
    const safePaymentId = assertPaymentId(paymentId)
    const idempotencyKey = randomUUID()

    return this.run(
      Effect.flatMap(MercadoPagoService, service =>
        service.refundPayment(safePaymentId, amount, idempotencyKey)
      )
    )
  }

  // ----------------------------------------------------------------
  // Assinaturas (preapproval)
  // ----------------------------------------------------------------

  async getSubscription(subscriptionId: string) {
    return this.run(
      Effect.flatMap(MercadoPagoService, service =>
        service.getSubscription(subscriptionId)
      )
    )
  }

  /**
   * Cancela uma assinatura recorrente.
   * MP usa PUT em /preapproval/:id com status=cancelled.
   */
  async cancelSubscription(subscriptionId: string) {
    const idempotencyKey = randomUUID()

    return this.run(
      Effect.flatMap(MercadoPagoService, service =>
        service.cancelSubscription(subscriptionId, idempotencyKey)
      )
    )
  }
}

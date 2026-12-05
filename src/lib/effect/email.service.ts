import { Cause, Data, Effect, Exit, Option } from 'effect'

/**
 * Serviço Effect de e-mail.
 *
 * O transporte (console/SMTP) é injetado como uma função assíncrona; o
 * serviço converte a chamada para `Effect` com erro tipado e devolve o erro
 * original na borda legada (`runEmailSender`), preservando o comportamento
 * dos controllers e services Express que já tratavam falhas de envio.
 *
 * Não há retry: reenviar e-mail pode duplicar mensagens quando a falha
 * acontece depois do aceite do servidor SMTP.
 */
export type EmailMessage = {
  readonly to: string
  readonly subject: string
  readonly html: string
  readonly text: string
}

export class EmailDeliveryError extends Data.TaggedError(
  'EmailDeliveryError'
)<{
  readonly provider: string
  readonly cause: unknown
}> {}

export interface EmailSenderApi {
  readonly send: (
    message: EmailMessage
  ) => Effect.Effect<void, EmailDeliveryError>
}

export function makeEmailSender(
  provider: string,
  send: (message: EmailMessage) => Promise<unknown>
): EmailSenderApi {
  return {
    send: message =>
      Effect.tryPromise({
        try: () => send(message),
        catch: cause => new EmailDeliveryError({ provider, cause }),
      }).pipe(Effect.asVoid),
  }
}

/**
 * Ponte para os consumidores que ainda expõem `Promise<void>`.
 * Relança o erro original do provedor (nodemailer/SMTP), como antes.
 */
export async function runEmailSender(
  sender: EmailSenderApi,
  message: EmailMessage
): Promise<void> {
  const exit = await Effect.runPromiseExit(sender.send(message))

  if (Exit.isSuccess(exit)) return

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) {
    if (failure.value instanceof EmailDeliveryError) {
      throw failure.value.cause ?? failure.value
    }
    throw failure.value
  }

  throw Cause.squash(exit.cause)
}

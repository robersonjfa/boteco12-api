import { Cause, Effect, Exit, Option } from 'effect'

/**
 * Executa um efeito `Effect` a partir de código assíncrono legado,
 * devolvendo o valor de sucesso ou relançando o erro tipado original.
 *
 * Diferente de `Effect.runPromise`, que embrulha a falha em `FiberFailure`,
 * aqui o chamador recebe o erro de domínio (ou o defeito) como antes da
 * migração. É a ponte usada pelos jobs/services que ainda expõem `Promise`.
 */
export async function runEffectPromise<A, E>(
  effect: Effect.Effect<A, E>
): Promise<A> {
  const exit = await Effect.runPromiseExit(effect)

  if (Exit.isSuccess(exit)) return exit.value

  const failure = Cause.failureOption(exit.cause)
  if (Option.isSome(failure)) throw failure.value

  throw Cause.squash(exit.cause)
}

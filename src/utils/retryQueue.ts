// Cola de descargas: pocas a la vez y con reintentos cada vez más espaciados (Supabase responde 429 si se le piden
// demasiadas portadas seguidas)

/**
 * @param limit - Cuántas tareas hay en marcha a la vez
 * @param delaysMs - Espera antes de cada reintento; agotados, la tarea falla con su último error
 * @returns Función que pone una tarea en la cola y devuelve su resultado
 */
export function createRetryQueue(limit: number, delaysMs: number[]) {
  let running = 0
  const waiting: (() => void)[] = []

  async function runInTurn<T>(task: () => Promise<T>): Promise<T> {
    if (running >= limit) await new Promise<void>((resolve) => waiting.push(resolve))
    else running++
    try {
      return await task()
    } finally {
      // El turno pasa al siguiente de la cola, si lo hay
      const next = waiting.shift()
      if (next) next()
      else running--
    }
  }

  return async function enqueue<T>(task: () => Promise<T>): Promise<T> {
    for (const delay of delaysMs) {
      try {
        return await runInTurn(task)
      } catch {
        // Espera sin ocupar turno: las que fallan no frenan a las demás
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
    return runInTurn(task)
  }
}

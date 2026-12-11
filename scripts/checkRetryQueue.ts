// Comprueba la cola de descargas de las portadas: límite de tareas a la vez, reintentos y error final
import assert from 'node:assert/strict'
import { createRetryQueue } from '../src/utils/retryQueue.ts'

const enqueue = createRetryQueue(3, [1, 1])
let running = 0
let peak = 0
const attempts = new Map<number, number>()
// La 0 falla siempre; las pares, dos veces; las demás, ninguna
const results = await Promise.allSettled(
  Array.from({ length: 20 }, (_, i) =>
    enqueue(async () => {
      peak = Math.max(peak, ++running)
      await new Promise((resolve) => setTimeout(resolve, 1))
      running--
      const attempt = (attempts.get(i) ?? 0) + 1
      attempts.set(i, attempt)
      if (i === 0 || (i % 2 === 0 && attempt <= 2)) throw new Error('429')
      return i
    })
  )
)
assert.equal(peak, 3, 'nunca más de 3 a la vez, y se aprovechan los 3 turnos')
assert.equal(results[0].status, 'rejected')
assert.equal(attempts.get(0), 3)
assert.deepEqual(results.slice(1).map((r) => r.status === 'fulfilled' && r.value), Array.from({ length: 19 }, (_, i) => i + 1))
// Los turnos quedan libres después
assert.equal(await enqueue(async () => 'ok'), 'ok')
// Una tarea que espera para reintentar no ocupa turno
const single = createRetryQueue(1, [50])
const order: string[] = []
await Promise.allSettled([
  single(() => Promise.reject(new Error('429'))).catch(() => order.push('fallida')),
  single(async () => order.push('buena')),
])
assert.deepEqual(order, ['buena', 'fallida'])

console.log('checkRetryQueue: ok')

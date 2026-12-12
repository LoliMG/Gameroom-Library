// Nivel de gráficos de la sala. Automático (por defecto): la sala mide sus fotogramas por segundo y baja o sube sola
// entre alto y bajo (AutoGraphics). Alto o bajo: fijo. Se guarda en este navegador y no en la cuenta: depende del
// ordenador, no de la persona
import { useSyncExternalStore } from 'react'

export type GraphicsLevel = 'high' | 'low'
export type GraphicsSetting = 'auto' | GraphicsLevel

/** Opciones en el orden en que se muestran en Ajustes, con su nombre */
export const GRAPHICS_SETTINGS: { value: GraphicsSetting; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'high', label: 'Alto' },
  { value: 'low', label: 'Bajo' },
]

/**
 * Qué cambia cada nivel. dpr: píxeles por píxel de pantalla ([mínimo, máximo]: en pantallas de alta densidad, más es más
 * nítido y más lento). multisampling: muestras del suavizado de bordes del postprocesado. bloom: brillo de las llamas.
 * shadows: sombras de la luz del ventanal. El postprocesado no se quita entero en ningún nivel: medido, pintar sin él
 * (directo al lienzo) costaba el doble de GPU que con él
 */
export const GRAPHICS: Record<GraphicsLevel, { dpr: number | [number, number]; multisampling: number; bloom: boolean; shadows: boolean }> = {
  high: { dpr: [1, 2], multisampling: 4, bloom: true, shadows: true },
  low: { dpr: 1, multisampling: 0, bloom: false, shadows: false },
}

const SETTING_KEY = 'graphics'
// Lo último que decidió el modo automático: la siguiente visita empieza ahí (un ordenador lento no empieza en alto)
const AUTO_LEVEL_KEY = 'graphics-auto'
const listeners = new Set<() => void>()

// localStorage puede fallar (ventana privada, datos bloqueados): entonces vale lo de por defecto y no se recuerda
function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const saved = localStorage.getItem(key)
    return allowed.includes(saved as T) ? (saved as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Sin almacenamiento: vale para esta visita
  }
}

let setting = read<GraphicsSetting>(SETTING_KEY, ['auto', 'high', 'low'], 'auto')
let autoLevel = read<GraphicsLevel>(AUTO_LEVEL_KEY, ['high', 'low'], 'high')
const notify = () => listeners.forEach((listener) => listener())

/** Cambia la opción de Ajustes (y la recuerda en este navegador) */
export function setGraphicsSetting(next: GraphicsSetting) {
  setting = next
  save(SETTING_KEY, next)
  notify()
}

/** Nivel elegido por el modo automático (solo cuenta con la opción Automático). Devuelve si ha cambiado */
export function setAutoGraphicsLevel(next: GraphicsLevel): boolean {
  if (next === autoLevel) return false
  autoLevel = next
  save(AUTO_LEVEL_KEY, next)
  notify()
  return true
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Opción elegida en Ajustes */
export const useGraphicsSetting = () => useSyncExternalStore(subscribe, () => setting)
/** Nivel con que se pinta la sala ahora (el automático o el fijo); se vuelve a pintar quien lo use cuando cambia */
export const useGraphicsLevel = () => useSyncExternalStore(subscribe, () => (setting === 'auto' ? autoLevel : setting))

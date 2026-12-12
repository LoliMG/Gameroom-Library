// Modo automático de gráficos: mide los fotogramas por segundo con PerformanceMonitor de drei y baja a bajo si la sala
// va lenta, o sube a alto si le sobra. Solo mide con la sala ya cargada: mientras carga, los tirones no cuentan
import { useRef } from 'react'
import { PerformanceMonitor } from '@react-three/drei'
import { setAutoGraphicsLevel, useGraphicsSetting } from '@/utils/graphics'
import { useSceneReady } from '@/utils/sceneReady'

// Tras bajar este número de veces se queda en bajo: así no salta de un nivel a otro sin parar (al subir, la sala
// vuelve a compilar sombreadores y da un tirón que la haría bajar otra vez)
const MAX_DECLINES = 2

function AutoGraphics() {
  const setting = useGraphicsSetting()
  const ready = useSceneReady()
  const declines = useRef(0)
  if (setting !== 'auto' || !ready) return null
  return (
    <PerformanceMonitor
      // drei cuenta como cambio cada medición buena aunque ya esté en alto: el límite de cambios va aquí, no en drei
      onDecline={() => {
        if (setAutoGraphicsLevel('low')) declines.current++
      }}
      onIncline={() => {
        if (declines.current < MAX_DECLINES) setAutoGraphicsLevel('high')
      }}
    />
  )
}

export default AutoGraphics

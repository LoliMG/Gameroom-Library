// Contador de rendimiento para medir la sala: solo aparece con ?stats en la dirección. Muestra fotogramas por segundo,
// dibujados (draw calls), triángulos y una estimación de la memoria gráfica de las texturas de la escena
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { CompressedTexture, Material, Mesh, Texture } from 'three'

const SHOW_STATS = new URLSearchParams(window.location.search).has('stats')
const REFRESH_MS = 500
// Las mipmaps (copias reducidas para ver de lejos) suman un tercio a cada textura
const MIPMAP_FACTOR = 4 / 3

// Memoria de las texturas de la escena (RGBA, 4 bytes por píxel). Cuenta cada imagen una vez: las copias de una
// textura (clone) comparten la imagen (source) y three.js la sube a la gráfica una sola vez
function textureMegabytes(materials: Set<Material>): number {
  const seen = new Set<Texture['source']>()
  let bytes = 0
  for (const material of materials) {
    // El taco de imágenes de los libros (batchedBooks) va en userData: no es un mapa normal del material
    for (const value of [...Object.values(material), ...Object.values(material.userData)]) {
      const texture = value as Texture | null
      if (!texture?.isTexture || seen.has(texture.source)) continue
      seen.add(texture.source)
      const { width = 0, height = 0, depth = 1 } = (texture.image ?? {}) as { width?: number; height?: number; depth?: number }
      // Las comprimidas (KTX2) ocupan lo que sus datos ya preparados para la tarjeta gráfica, con sus reducciones
      const { mipmaps } = texture as CompressedTexture
      bytes += (texture as CompressedTexture).isCompressedTexture
        ? mipmaps.reduce((sum, mipmap) => sum + mipmap.data.byteLength, 0)
        : width * height * depth * 4 * (texture.generateMipmaps ? MIPMAP_FACTOR : 1)
    }
  }
  return bytes / 1e6
}

function RenderStats() {
  // get: el renderizador se lee al usarlo (en el efecto y en cada fotograma), no al pintar el componente
  const get = useThree((state) => state.get)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const frames = useRef({ count: 0, since: 0, calls: 0, triangles: 0 })

  // El postprocesado dibuja varias pasadas por fotograma: se suman todas y se pone a cero al empezar el siguiente
  useEffect(() => {
    const { gl } = get()
    gl.info.autoReset = false
    const panel = document.createElement('div')
    panel.setAttribute('aria-hidden', 'true')
    panel.style.cssText =
      'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:1000;padding:4px 10px;border-radius:6px;' +
      'background:rgba(0,0,0,.7);color:#9f9;font:12px monospace;white-space:pre;pointer-events:none'
    document.body.append(panel)
    panelRef.current = panel
    return () => {
      gl.info.autoReset = true
      panel.remove()
    }
  }, [get])

  // Prioridad negativa: se ejecuta antes de que se dibuje el fotograma, con los datos del anterior completos
  useFrame(({ gl, scene }) => {
    const stats = frames.current
    stats.count++
    stats.calls = gl.info.render.calls
    stats.triangles = gl.info.render.triangles
    gl.info.reset()
    const now = performance.now()
    stats.since ||= now
    if (!panelRef.current || now - stats.since < REFRESH_MS) return
    const materials = new Set<Material>()
    scene.traverseVisible((object) => {
      const mesh = object as Mesh
      if (mesh.isMesh) [mesh.material].flat().forEach((material) => materials.add(material))
    })
    const fps = (stats.count * 1000) / (now - stats.since)
    panelRef.current.textContent =
      `${fps.toFixed(0)} fps · ${stats.calls} dibujados · ${(stats.triangles / 1000).toFixed(0)} mil triángulos · ` +
      `${gl.info.memory.textures} texturas · ~${textureMegabytes(materials).toFixed(0)} MB`
    stats.count = 0
    stats.since = now
  }, -1)

  return null
}

export default function MaybeRenderStats() {
  return SHOW_STATS ? <RenderStats /> : null
}

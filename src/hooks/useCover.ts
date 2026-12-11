// Portada de un libro como textura (suspende hasta que está lista). Se piden pocas a la vez y con reintentos; si una
// no llega, devuelve una portada lisa: un error obligaría a React a volver a montar toda la escena 3D por cada una
import { useEffect } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { CanvasTexture, Loader, LoadingManager, SRGBColorSpace, TextureLoader } from 'three'
import type { Texture } from 'three'
import { createRetryQueue } from '@/utils/retryQueue'

const enqueue = createRetryQueue(8, [1000, 3000])
// Con su propio gestor: la pantalla de carga cuenta cada portada una vez (en CoverLoader), no cada intento
const textureLoader = new TextureLoader(new LoadingManager())

const BLANK_COVER_COLOR = '#6b5b4d'

function blankCover(): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 3
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = BLANK_COVER_COLOR
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  return new CanvasTexture(canvas)
}

class CoverLoader extends Loader<Texture> {
  load(url: string, onLoad: (texture: Texture) => void) {
    this.manager.itemStart(url)
    enqueue(() => textureLoader.loadAsync(url))
      .catch(() => {
        console.warn('[sala] No se pudo cargar una portada; el libro se muestra con una lisa:', url)
        return blankCover()
      })
      .then((texture) => {
        texture.colorSpace = SRGBColorSpace
        onLoad(texture)
        this.manager.itemEnd(url)
      })
  }
}

export default function useCover(url: string): Texture {
  const gl = useThree((state) => state.gl)
  const texture = useLoader(CoverLoader, url)
  // Se sube a la gráfica ya, no la primera vez que se ve (evita tirones al girar la cámara)
  useEffect(() => gl.initTexture(texture), [gl, texture])
  return texture
}

// Portada de un libro como textura (suspende hasta que está lista), reducida al ancho que se ve en la sala. Se piden
// pocas a la vez y con reintentos; si una no llega, devuelve una portada lisa: un error obligaría a React a volver a
// montar toda la escena 3D por cada una
import { useEffect } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { CanvasTexture, ImageLoader, Loader, LoadingManager, SRGBColorSpace, Texture } from 'three'
import { createRetryQueue } from '@/utils/retryQueue'

const enqueue = createRetryQueue(8, [1000, 3000])
// Con su propio gestor y sin avisar al de three.js: la pantalla de carga no espera a las portadas (cada libro aparece
// cuando llega la suya, con su propio Suspense en CoverBoundary)
const imageLoader = new ImageLoader(new LoadingManager())
// Separa la dirección de la portada y su ancho máximo en la clave de la caché de useLoader (url#ancho)
const SIZE_SEPARATOR = '#'

const BLANK_COVER_COLOR = '#6b5b4d'

function canvasOf(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx)
  return canvas
}

// La portada reducida a maxWidth (sin agrandar las pequeñas): la memoria gráfica crece con los píxeles
function shrink(image: HTMLImageElement, maxWidth: number): HTMLImageElement | HTMLCanvasElement {
  if (image.width <= maxWidth) return image
  const height = Math.round((image.height * maxWidth) / image.width)
  return canvasOf(maxWidth, height, (ctx) => {
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, maxWidth, height)
  })
}

class CoverLoader extends Loader<Texture> {
  load(key: string, onLoad: (texture: Texture) => void) {
    const cut = key.lastIndexOf(SIZE_SEPARATOR)
    const url = key.slice(0, cut)
    const maxWidth = Number(key.slice(cut + 1))
    enqueue(() => imageLoader.loadAsync(url))
      .then((image) => new Texture(shrink(image, maxWidth)))
      .catch(() => {
        console.warn('[sala] No se pudo cargar una portada; el libro se muestra con una lisa:', url)
        return new CanvasTexture(canvasOf(2, 3, (ctx) => {
          ctx.fillStyle = BLANK_COVER_COLOR
          ctx.fillRect(0, 0, 2, 3)
        }))
      })
      .then((texture) => {
        texture.colorSpace = SRGBColorSpace
        texture.needsUpdate = true
        onLoad(texture)
      })
  }
}

/**
 * @param url - Dirección de la portada
 * @param maxWidth - Ancho máximo en píxeles con que se guarda en la gráfica
 */
export default function useCover(url: string, maxWidth: number): Texture {
  const gl = useThree((state) => state.gl)
  const texture = useLoader(CoverLoader, `${url}${SIZE_SEPARATOR}${maxWidth}`)
  // Se sube a la gráfica ya, no la primera vez que se ve (evita tirones al girar la cámara)
  useEffect(() => gl.initTexture(texture), [gl, texture])
  return texture
}

import { useEffect, useMemo, useRef } from 'react'
// Tipo de los eventos de puntero de React Three Fiber (llevan además el punto 3D tocado, el objeto, etc.)
import type { ThreeEvent } from '@react-three/fiber'
import type { Book as BookData } from '@/types'
// Sparkles de drei para el humillo del libro localizado
import { Sparkles } from '@react-three/drei'
import useCover from '@/hooks/useCover'
// Caja del libro (para los clics) y material de la cinta
import { BoxGeometry, MeshStandardMaterial } from 'three'
import type { Mesh } from 'three'
import { BOOK_LAYER, drawBookLayer, removeBook, setBookGlow, updateBook } from '@/scene/books/batchedBooks'
// Generadores de las imágenes del lomo y la contraportada
import { generateSpineTexture, generateBackCoverTexture, paletteFromCover } from '@/scene/books/bookTextureGenerator'

// Libro seleccionado (selección múltiple): portada, contraportada y lomo brillan en dorado (se nota igual en libros
// claros y oscuros; un tinte translúcido por encima apenas se veía en los claros) y, desde Bookshelf, sale un poco de la balda
const SELECTED_GLOW = '#ffb52e'
const SELECTED_GLOW_INTENSITY = 0.35
// Libro localizado desde la consola: brillo azul intenso (el Bloom de Effects le da halo) y chispas que flotan alrededor
const LOCATED_GLOW = '#3d9bff'
const LOCATED_GLOW_INTENSITY = 1.1
const LOCATED_SPARKLES = { count: 45, size: 5, speed: 0.6, opacity: 1, noise: 1.5, color: '#8fd3ff' }
// Cuánto más grande que el libro es la nube de chispas (metros por cada lado) y cuánto sube por encima
const LOCATED_SPARKLES_MARGIN = 0.05
const LOCATED_SPARKLES_RISE = 0.06

// Cinta de marcapáginas de los libros empezados: asoma por arriba y cuelga por el lomo, más larga cuanto más se lleva
// (en fracción del alto del libro), estrecha y pegada al borde de la portada para no tapar el título
// Lomo a la mitad de resolución (128 × 512): en la balda no se ve más detalle y ocupa cuatro veces menos memoria
const SPINE_SCALE = 0.5
// Portada en la balda: ancho máximo en píxeles (la grande está en la ficha del libro)
const COVER_MAX_WIDTH = 256

const RIBBON_MIN_LENGTH = 0.1
const RIBBON_MAX_LENGTH = 0.6
const RIBBON_WIDTH = 0.007
const RIBBON_THICKNESS = 0.0012
const RIBBON_TOP_LENGTH = 0.02 // Lo que se ve sobre el canto de arriba, desde el lomo hacia dentro
const ribbonMaterial = new MeshStandardMaterial({ color: '#9e1b2c', roughness: 0.55 })

interface BookProps {
  /** Centro del libro en la balda [x, y, z] */
  position: [number, number, number]
  /** Giro sobre Y: 0 de canto (lomo a la vista), -90° de frente (portada a la vista) */
  rotationY?: number
  width: number
  height: number
  depth: number
  /** Clic en el libro (con el evento: Ctrl lo suma a la selección) */
  onSelect: (book: BookData, event: ThreeEvent<MouseEvent>) => void
  /** Botón pulsado sobre el libro: offsetX es el punto agarrado respecto a su centro, a lo largo de la balda */
  onGrab: (book: BookData, offsetX: number, event: ThreeEvent<PointerEvent>) => void
  book: BookData
  selected?: boolean
  /** Localizado desde la consola: brilla en azul con chispas hasta que se pulsa */
  located?: boolean
  /** Cuánto se lleva leído (0 a 1): con un valor entre los dos, asoma la cinta de marcapáginas */
  progress?: number
}

// En este archivo, "Book" es el componente; el tipo del libro se importa como BookData
function Book({ position, rotationY = 0, width, height, depth, onSelect, onGrab, book, selected = false, located = false, progress }: BookProps) {
  const coverTexture = useCover(book.cover, COVER_MAX_WIDTH)

  // Libros sin paleta calibrada a mano: los colores del lomo y la contraportada salen de su portada
  const styledBook = useMemo(
    // (la imagen de la textura es un <img>, o un <canvas> si la portada no ha llegado)
    () => (book.spineGradient ? book : { ...book, ...paletteFromCover(coverTexture.image as HTMLImageElement | HTMLCanvasElement) }),
    [book, coverTexture]
  )

  // Generación procedimental en Canvas 2D del lomo (con autor, título grande y editorial)
  const spineTexture = useMemo(() => generateSpineTexture(styledBook, SPINE_SCALE), [styledBook])

  // Generación procedimental en Canvas 2D de la contraportada (con sinopsis y código de barras)
  const backTexture = useMemo(() => generateBackCoverTexture(styledBook), [styledBook])

  // Portada, contraportada y lomo en un lienzo: es la capa de este libro en el taco de imágenes de batchedBooks, que dibuja
  // todos los libros de una vez. Esta malla no se dibuja (está en BOOK_LAYER): recibe los clics, la selección y el arrastre
  const layerCanvas = useMemo(() => {
    const cover = coverTexture.image as HTMLImageElement | HTMLCanvasElement
    // Sin lienzo 2D (navegador muy raro) se usa la portada en su lugar: el libro se ve, aunque sin lomo pintado
    const back = (backTexture?.image as HTMLCanvasElement | undefined) ?? cover
    const spine = (spineTexture?.image as HTMLCanvasElement | undefined) ?? cover
    return drawBookLayer(cover, back, spine)
  }, [coverTexture, backTexture, spineTexture])
  const meshRef = useRef<Mesh>(null)
  const geometry = useMemo(() => new BoxGeometry(width, height, depth), [width, height, depth])
  useEffect(() => () => geometry.dispose(), [geometry])
  // Se quita del grupo al desmontarse (efecto aparte: si cambian las imágenes o las medidas, conserva su hueco y su brillo)
  useEffect(() => {
    const mesh = meshRef.current
    return () => {
      if (mesh) removeBook(mesh)
    }
  }, [])
  useEffect(() => {
    if (meshRef.current) updateBook(meshRef.current, layerCanvas, width, height, depth)
  }, [layerCanvas, width, height, depth])
  // Brillo de seleccionado o localizado (va después: el libro ya está en el grupo)
  useEffect(() => {
    if (!meshRef.current) return
    if (located) setBookGlow(meshRef.current, LOCATED_GLOW, LOCATED_GLOW_INTENSITY)
    else if (selected) setBookGlow(meshRef.current, SELECTED_GLOW, SELECTED_GLOW_INTENSITY)
    else setBookGlow(meshRef.current, '#000000', 0)
  }, [selected, located])

  // Cinta de marcapáginas: solo en libros empezados y sin acabar
  const ribbonLength = progress !== undefined && progress > 0 && progress < 1 ? height * (RIBBON_MIN_LENGTH + progress * (RIBBON_MAX_LENGTH - RIBBON_MIN_LENGTH)) : 0
  const ribbonX = width / 2 - RIBBON_WIDTH / 2 - 0.002

  // Manejador del evento de clic sobre el libro
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    // event.stopPropagation() detiene la propagación del raycasting de React Three Fiber;
    // evita que el clic atraviese hacia otros objetos 3D que se encuentren detrás
    event.stopPropagation()

    // Notificación al componente padre con el libro pulsado (y el evento: con Ctrl se suma a la selección)
    if (onSelect) {
      onSelect(book, event)
    }
  }

  return (
    // Malla 3D del libro de canto. No proyecta sombra: dentro de las baldas no se nota (ya las dan los laterales y las
    // tablas) y dibujar las sombras de todos los libros era más de la mitad del trabajo de cada fotograma
    <mesh
      position={position}
      rotation={[0, rotationY, 0]}
      ref={meshRef}
      layers={BOOK_LAYER}
      geometry={geometry}
      // La selección con recuadro (SelectionBox) busca los libros de la escena por este id
      userData={{ bookId: book.id }}
      onClick={handleClick}
      // Arrastre: se agarra con el botón izquierdo; lo suelta la zona de la balda que hay detrás (Bookshelf)
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.stopPropagation()
        // Punto agarrado respecto al centro del libro, a lo largo de la balda (contando el giro si está volteado):
        // así no salta a centrarse en el puntero
        const local = event.object.worldToLocal(event.point.clone())
        onGrab(book, local.x * Math.cos(rotationY) + local.z * Math.sin(rotationY), event)
      }}
    >
      {/* Cinta de marcapáginas: sobre el canto de arriba y colgando por el lomo (+Z) */}
      {ribbonLength > 0 && (
        <>
          <mesh position={[ribbonX, height / 2 - ribbonLength / 2 + RIBBON_THICKNESS, depth / 2 + RIBBON_THICKNESS / 2]} material={ribbonMaterial}>
            <boxGeometry args={[RIBBON_WIDTH, ribbonLength, RIBBON_THICKNESS]} />
          </mesh>
          <mesh position={[ribbonX, height / 2 + RIBBON_THICKNESS / 2, depth / 2 - RIBBON_TOP_LENGTH / 2]} material={ribbonMaterial}>
            <boxGeometry args={[RIBBON_WIDTH, RIBBON_THICKNESS, RIBBON_TOP_LENGTH]} />
          </mesh>
        </>
      )}
      {/* Humillo de chispas azules alrededor del libro localizado. No recibe clics (raycast vacío): así los clics y el
          arrastre siguen siendo del libro */}
      {located && (
        <Sparkles
          {...LOCATED_SPARKLES}
          position={[0, LOCATED_SPARKLES_RISE, 0]}
          scale={[width + 2 * LOCATED_SPARKLES_MARGIN, height + 2 * LOCATED_SPARKLES_MARGIN, depth + 2 * LOCATED_SPARKLES_MARGIN]}
          raycast={() => null}
        />
      )}
    </mesh>
  )
}

export default Book

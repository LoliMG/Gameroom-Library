// Pone en la escena los libros dibujados de una vez (batchedBooks) y los mantiene al día en cada fotograma
import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BOOK_LAYER, booksGroup, disposeBatch, updateBatch } from '@/scene/books/batchedBooks'

function BookBatch() {
  const get = useThree((state) => state.get)
  // Los libros con los clics están en su capa: el raycaster de React Three Fiber también tiene que mirarla
  useEffect(() => {
    const { raycaster } = get()
    raycaster.layers.enable(BOOK_LAYER)
    return () => {
      raycaster.layers.disable(BOOK_LAYER)
      disposeBatch()
    }
  }, [get])
  // Antes de pintar (prioridad negativa: no toma el control del pintado), con las posiciones de este fotograma
  useFrame(({ gl, clock }) => updateBatch(gl, clock.elapsedTime * 1000), -1)
  return <primitive object={booksGroup} />
}

export default BookBatch

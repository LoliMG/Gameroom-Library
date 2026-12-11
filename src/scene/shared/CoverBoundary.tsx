// Envoltorio de cada libro de la sala mientras carga su portada (Suspense) y por si falla al dibujarse (límite de
// errores): solo se quita ese libro, en vez de tumbar toda la escena 3D. Si la portada no llega no hay error: useCover
// devuelve una lisa
import { Component, Suspense } from 'react'
import type { ReactNode } from 'react'

interface CoverBoundaryProps {
  children: ReactNode
}

// Los límites de errores de React solo se pueden escribir como clase
class CoverBoundary extends Component<CoverBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.warn('[sala] Un libro ha fallado al dibujarse y no se muestra:', error.message)
  }

  render() {
    if (this.state.failed) return null
    return <Suspense fallback={null}>{this.props.children}</Suspense>
  }
}

export default CoverBoundary

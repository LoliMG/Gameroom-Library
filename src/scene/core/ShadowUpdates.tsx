// Sombras que no se recalculan en cada fotograma: la sala casi nunca se mueve, así que el mapa de sombras solo se vuelve
// a dibujar cuando algo que da sombra cambia (se mueve, aparece o desaparece, se abre una hoja del ventanal, carga su
// textura) o cambia una luz con sombra (p. ej. al pasar de gráficos bajos a altos)
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { InstancedMesh, Light, Material, Mesh, SkinnedMesh } from 'three'

function ShadowUpdates() {
  const get = useThree((s) => s.get)
  // Huella del fotograma anterior: ids, matrices y versiones de todo lo que da sombra, en orden de recorrido
  const last = useRef<(number | string)[]>([])

  useEffect(() => {
    const { shadowMap } = get().gl
    shadowMap.autoUpdate = false
    shadowMap.needsUpdate = true
    return () => {
      shadowMap.autoUpdate = true
    }
  }, [get])

  // Las matrices se actualizan al pintar: lo movido en este fotograma se ve en el siguiente, y la sombra va un
  // fotograma por detrás (no se nota)
  useFrame(({ gl, scene }) => {
    const print = last.current
    let i = 0
    let changed = false
    const push = (value: number | string) => {
      if (print[i] !== value) {
        print[i] = value
        changed = true
      }
      i++
    }
    const pushMatrix = (elements: ArrayLike<number>) => {
      for (let k = 0; k < 16; k++) push(elements[k])
    }
    scene.traverseVisible((object) => {
      if (!object.castShadow) return
      if ((object as Light).isLight) {
        push(object.id)
        pushMatrix(object.matrixWorld.elements)
        return
      }
      const mesh = object as Mesh
      if (!mesh.isMesh) return
      push(mesh.id)
      pushMatrix(mesh.matrixWorld.elements)
      push(mesh.geometry.id)
      const position = mesh.geometry.attributes.position
      push(position && 'version' in position ? position.version : 0)
      // Con varios materiales basta el primero: en esta sala no cambian por separado
      const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material & { map?: { version: number } | null }
      push(material.uuid)
      push(material.version)
      push(material.map?.version ?? 0)
      const instanced = mesh as InstancedMesh
      if (instanced.isInstancedMesh) {
        push(instanced.count)
        push(instanced.instanceMatrix.version)
      }
      const skinned = mesh as SkinnedMesh
      if (skinned.isSkinnedMesh) for (const bone of skinned.skeleton.bones) pushMatrix(bone.matrixWorld.elements)
    })
    if (print.length !== i) {
      print.length = i
      changed = true
    }
    if (changed) gl.shadowMap.needsUpdate = true
  })

  return null
}

export default ShadowUpdates

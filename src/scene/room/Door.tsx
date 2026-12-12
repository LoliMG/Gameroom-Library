// Importación de useMemo de React
import { useMemo } from 'react'
// useModel (useGLTF de drei con texturas KTX2) para carga del modelo GLB
import useModel from '@/hooks/useModel'
// Importación del manifiesto centralizado de modelos 3D
import { modelsManifest } from '@/data/modelsManifest'
import type { Mesh, Object3D } from 'three'
// Vector3Tuple: [x, y, z] en metros (el formato que aceptan position y rotation en React Three Fiber)
import type { Vector3Tuple } from 'three'

// Escala por defecto para convertir unidades cm del modelo original a metros (~2.21 m de altura)
const DEFAULT_SCALE = modelsManifest.door.scale // 0.009

// Helper para aislar la puerta principal (nodo '01') y habilitar sombras en sus mallas
function setupDoorScene<T extends Object3D>(scene: T): T {
  // El archivo door.glb contiene dos puertas adyacentes: '01' (cerrada) y '01_1' (abierta de muestra).
  // Eliminamos '01_1' para conservar únicamente la puerta de entrada principal limpia.
  const duplicateDoorNode = scene.getObjectByName('01_1')
  if (duplicateDoorNode && duplicateDoorNode.parent) {
    duplicateDoorNode.parent.remove(duplicateDoorNode)
  }

  // Habilitamos sombras en la hoja de la puerta, marco y manilla
  scene.traverse((node) => {
    if ((node as Mesh).isMesh) {
      node.castShadow = true
      node.receiveShadow = true
    }
  })

  return scene
}

/**
 * Componente para renderizar la puerta de entrada de madera antigua (door.glb)
 * ubicada en la pared b en el hueco entre las estanterías del fondo y el sofá.
 */
function Door({
  position = [2.17, -1.0, -0.30],
  rotation = [0, -Math.PI / 2, 0],
  scale = DEFAULT_SCALE,
}: { position?: Vector3Tuple; rotation?: Vector3Tuple; scale?: number }) {
  // Carga del modelo GLB desde el manifiesto
  const { scene } = useModel(modelsManifest.door.url)

  // Clonación y configuración de la escena (aislando la puerta cerrada y activando sombras)
  const clonedScene = useMemo(() => setupDoorScene(scene.clone()), [scene])

  return (
    <primitive
      object={clonedScene}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  )
}

export default Door

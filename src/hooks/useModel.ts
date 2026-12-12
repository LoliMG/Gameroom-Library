// Carga de los modelos .glb: useGLTF de drei con el lector de texturas KTX2 (comprimidas también dentro de la tarjeta
// gráfica: ocupan unas ocho veces menos memoria que una imagen normal)
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import type { GLTFLoader } from 'three-stdlib'

// shortcut: public/basis/ es una copia de node_modules/three/examples/jsm/libs/basis/; al actualizar three.js hay que
// volver a copiarla (si no coincide con KTX2Loader, las texturas no se descomprimen)
const TRANSCODER_PATH = '/basis/'

// Uno para toda la sala: averigua una vez qué formatos comprimidos entiende la tarjeta gráfica
let ktx2Loader: KTX2Loader | null = null

/**
 * Modelo .glb ya cargado (suspende mientras llega, como useGLTF).
 * @param extendLoader - Ajustes extra del cargador (por ejemplo withSpecularGlossiness)
 */
export default function useModel(url: string, extendLoader?: (loader: GLTFLoader) => void) {
  const gl = useThree((state) => state.gl)
  return useGLTF(url, true, true, (loader) => {
    ktx2Loader ??= new KTX2Loader().setTranscoderPath(TRANSCODER_PATH).detectSupport(gl)
    // El cargador de drei es la copia de three-stdlib: su tipo de KTX2Loader es otro, pero se usa igual
    loader.setKTX2Loader(ktx2Loader as unknown as Parameters<GLTFLoader['setKTX2Loader']>[0])
    extendLoader?.(loader)
  })
}

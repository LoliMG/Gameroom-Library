// Todos los libros de la sala dibujados de una vez (dos pasadas: caras con imagen y cantos de las hojas), como en los
// videojuegos. Cada libro (Book) sigue siendo un objeto propio que recibe los clics, la selección y el arrastre, pero
// está en una capa que la cámara no dibuja (BOOK_LAYER). Aquí, en cada fotograma, se copia su posición a una copia de
// una caja común, y su portada, contraportada y lomo van en una capa de un taco de imágenes de la tarjeta gráfica
// (textura de capas): la copia número N lee la capa N, así que cada libro conserva sus imágenes propias.
import { BoxGeometry, BufferAttribute, Color, DataArrayTexture, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three'
import type { Object3D, WebGLRenderer } from 'three'
import { generatePagesTexture } from '@/scene/books/bookTextureGenerator'

/** Capa de los libros: la cámara no la dibuja, los clics sí la miran (BookBatch la activa en el raycaster) */
export const BOOK_LAYER = 1

// Capa del taco, en píxeles: lomo a la izquierda y, a su derecha, portada encima de la contraportada. Con un margen
// relleno con el borde de cada imagen, para que de lejos (imágenes reducidas) no se mezclen los colores de al lado
const PADDING = 4
const SPINE = { x: 0, y: 0, w: 128, h: 512 }
const COVER = { x: SPINE.w + 2 * PADDING, y: 0, w: 256, h: 384 }
const BACK = { x: COVER.x, y: COVER.h + 2 * PADDING, w: 192, h: 288 }
const LAYER_WIDTH = COVER.x + COVER.w
const LAYER_HEIGHT = Math.max(SPINE.h, BACK.y + BACK.h)
// El taco crece de tantas en tantas capas (cada una ocupa ~1,4 MB en la gráfica)
const LAYERS_STEP = 32
// Las imágenes reducidas (mipmaps) del taco se rehacen como mucho cada tanto: al cargar llegan muchas portadas seguidas
const MIPMAPS_EVERY_MS = 250

type LayerImage = HTMLImageElement | HTMLCanvasElement

/** Lienzo con la capa de un libro: lomo, portada y contraportada en su sitio (cada imagen se estira a su hueco) */
export function drawBookLayer(cover: LayerImage, back: LayerImage, spine: LayerImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = LAYER_WIDTH
  canvas.height = LAYER_HEIGHT
  const ctx = canvas.getContext('2d')
  if (ctx) {
    for (const [image, { x, y, w, h }] of [[spine, SPINE], [cover, COVER], [back, BACK]] as const) {
      // Primero estirada un poco (el margen) y encima en su sitio exacto
      ctx.drawImage(image, x - PADDING, y - PADDING, w + 2 * PADDING, h + 2 * PADDING)
      ctx.drawImage(image, x, y, w, h)
    }
  }
  return canvas
}

// Caja de 1 × 1 × 1 que cada copia escala a las medidas de su libro. Caras de BoxGeometry, en su orden: +X portada,
// -X contraportada, +Y canto de arriba, -Y canto de abajo, +Z lomo, -Z canto de detrás
const VERTICES_PER_FACE = 4
const INDICES_PER_FACE = 6
function faceGeometry(faces: number[], rects?: Map<number, typeof SPINE>) {
  const geometry = new BoxGeometry(1, 1, 1)
  const uv = geometry.attributes.uv
  // Sin volteo vertical al subir el lienzo: v = 0 es su fila de arriba
  rects?.forEach((rect, face) => {
    for (let i = face * VERTICES_PER_FACE; i < (face + 1) * VERTICES_PER_FACE; i++) {
      uv.setXY(i, (rect.x + uv.getX(i) * rect.w) / LAYER_WIDTH, (rect.y + (1 - uv.getY(i)) * rect.h) / LAYER_HEIGHT)
    }
  })
  const source = geometry.index!.array
  const index = new Uint16Array(faces.length * INDICES_PER_FACE)
  faces.forEach((face, i) => index.set(source.subarray(face * INDICES_PER_FACE, (face + 1) * INDICES_PER_FACE), i * INDICES_PER_FACE))
  geometry.setIndex(new BufferAttribute(index, 1))
  geometry.clearGroups()
  return geometry
}
const coverGeometry = faceGeometry([0, 1, 4], new Map([[0, COVER], [1, BACK], [4, SPINE]]))
const pagesGeometry = faceGeometry([2, 3, 5])

// Material de las caras con imagen: lee la capa de su copia (gl_InstanceID) y suma el brillo de seleccionado o localizado
const atlasUniform: { value: DataArrayTexture | null } = { value: null }
const coverMaterial = new MeshStandardMaterial()
coverMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.bookAtlas = atlasUniform
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 instanceGlow;\nvarying vec3 vGlow;\nvarying vec2 vBookUv;\nflat varying int vLayer;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = instanceGlow;\nvBookUv = uv;\nvLayer = gl_InstanceID;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray bookAtlas;\nvarying vec3 vGlow;\nvarying vec2 vBookUv;\nflat varying int vLayer;')
    .replace('#include <map_fragment>', 'diffuseColor *= texture(bookAtlas, vec3(vBookUv, float(vLayer)));')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;')
}
// Cantos de las hojas: la misma textura y el mismo material para todos los libros
const pagesMaterial = new MeshStandardMaterial({ map: generatePagesTexture() })

interface Entry {
  object: Object3D
  canvas: HTMLCanvasElement
  size: Vector3
  glow: Color
  slot: number
  dirty: boolean
}
const entries = new Map<Object3D, Entry>()
const freeSlots: number[] = []
let slotCount = 0

/** Añade un libro (su objeto con los clics) o cambia sus imágenes o medidas */
export function updateBook(object: Object3D, canvas: HTMLCanvasElement, width: number, height: number, depth: number) {
  const entry = entries.get(object)
  if (entry) {
    entry.canvas = canvas
    entry.size.set(width, height, depth)
    entry.dirty = true
    return
  }
  entries.set(object, { object, canvas, size: new Vector3(width, height, depth), glow: new Color(0), slot: freeSlots.pop() ?? slotCount++, dirty: true })
}

/** Brillo del libro (color por intensidad; negro sin brillo) */
export function setBookGlow(object: Object3D, color: string, intensity: number) {
  entries.get(object)?.glow.set(color).multiplyScalar(intensity)
}

/** Quita un libro (al desmontarse): su hueco queda para el siguiente */
export function removeBook(object: Object3D) {
  const entry = entries.get(object)
  if (!entry) return
  entries.delete(object)
  freeSlots.push(entry.slot)
}

/** Grupo con las dos mallas de copias: se pone en la escena una vez (BookBatch) */
export const booksGroup = new Group()
let capacity = 0
let atlas: DataArrayTexture | null = null
let coverMesh: InstancedMesh | null = null
let pagesMesh: InstancedMesh | null = null
let glowAttribute: InstancedBufferAttribute | null = null
let mipmapsStale = false
let lastMipmaps = 0

// Taco y mallas para tantas copias; al crecer se rehacen y se vuelven a subir todas las capas
function allocate(layers: number) {
  disposeBatch()
  capacity = layers
  atlas = new DataArrayTexture(null, LAYER_WIDTH, LAYER_HEIGHT, layers)
  atlas.colorSpace = SRGBColorSpace
  atlas.generateMipmaps = true
  // Sin datos en memoria: la gráfica reserva el taco y cada capa se sube desde su lienzo (uploadLayer)
  atlas.source.dataReady = false
  atlas.needsUpdate = true
  atlasUniform.value = atlas
  coverMaterial.userData.bookAtlas = atlas // Para el contador de memoria (?stats)
  glowAttribute = new InstancedBufferAttribute(new Float32Array(layers * 3), 3)
  coverGeometry.setAttribute('instanceGlow', glowAttribute)
  coverMesh = new InstancedMesh(coverGeometry, coverMaterial, layers)
  pagesMesh = new InstancedMesh(pagesGeometry, pagesMaterial, layers)
  for (const mesh of [coverMesh, pagesMesh]) {
    // Los libros se mueven (arrastre): la esfera que lo envuelve todo no se recalcula, así que no se descarta nunca
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    booksGroup.add(mesh)
  }
  entries.forEach((entry) => (entry.dirty = true))
}

/** Libera el taco y las mallas (al desmontar BookBatch) */
export function disposeBatch() {
  atlas?.dispose()
  for (const mesh of [coverMesh, pagesMesh]) {
    if (!mesh) continue
    booksGroup.remove(mesh)
    mesh.dispose()
  }
  atlas = coverMesh = pagesMesh = glowAttribute = null
  capacity = 0
}

function uploadLayer(gl: WebGLRenderer, texture: DataArrayTexture, canvas: HTMLCanvasElement, layer: number) {
  const ctx = gl.getContext() as WebGL2RenderingContext
  const webglTexture = (gl.properties.get(texture) as { __webglTexture?: WebGLTexture }).__webglTexture
  if (!webglTexture) return false
  // Por el estado de three.js (que recuerda lo último que se fijó), no directamente sobre el contexto
  gl.state.bindTexture(ctx.TEXTURE_2D_ARRAY, webglTexture)
  gl.state.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, false)
  gl.state.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  ctx.texSubImage3D(ctx.TEXTURE_2D_ARRAY, 0, 0, 0, layer, LAYER_WIDTH, LAYER_HEIGHT, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, canvas)
  return true
}

const matrix = new Matrix4()
const hidden = new Matrix4().makeScale(0, 0, 0)
const isShown = (object: Object3D | null) => {
  for (let node = object; node; node = node.parent) if (!node.visible) return false
  return true
}

/** Cada fotograma: posiciones y brillos de las copias y, si hay, imágenes nuevas al taco */
export function updateBatch(gl: WebGLRenderer, now: number) {
  if (slotCount > capacity) {
    // shortcut: sin tope por encima de MAX_ARRAY_TEXTURE_LAYERS (2048 en casi todas las gráficas, 256 como mínimo);
    // con más libros que eso habría que repartirlos en varios tacos
    const maxLayers = (gl.getContext() as WebGL2RenderingContext).getParameter(WebGL2RenderingContext.MAX_ARRAY_TEXTURE_LAYERS) as number
    allocate(Math.min(maxLayers, Math.ceil((slotCount + 1) / LAYERS_STEP) * LAYERS_STEP))
  }
  if (!atlas || !coverMesh || !pagesMesh || !glowAttribute) return
  if (atlas.version > 0 && !(gl.properties.get(atlas) as { __webglTexture?: WebGLTexture }).__webglTexture) gl.initTexture(atlas)

  for (let slot = 0; slot < capacity; slot++) coverMesh.setMatrixAt(slot, hidden)
  entries.forEach((entry) => {
    if (entry.slot >= capacity) return
    entry.object.updateWorldMatrix(true, false)
    if (isShown(entry.object)) matrix.copy(entry.object.matrixWorld).scale(entry.size)
    else matrix.copy(hidden)
    coverMesh!.setMatrixAt(entry.slot, matrix)
    glowAttribute!.setXYZ(entry.slot, entry.glow.r, entry.glow.g, entry.glow.b)
    if (entry.dirty && uploadLayer(gl, atlas!, entry.canvas, entry.slot)) {
      entry.dirty = false
      mipmapsStale = true
    }
  })
  pagesMesh.instanceMatrix.array.set(coverMesh.instanceMatrix.array)
  coverMesh.count = pagesMesh.count = Math.min(slotCount, capacity)
  coverMesh.instanceMatrix.needsUpdate = pagesMesh.instanceMatrix.needsUpdate = glowAttribute.needsUpdate = true

  if (mipmapsStale && now - lastMipmaps >= MIPMAPS_EVERY_MS) {
    const ctx = gl.getContext() as WebGL2RenderingContext
    gl.state.bindTexture(ctx.TEXTURE_2D_ARRAY, (gl.properties.get(atlas) as { __webglTexture: WebGLTexture }).__webglTexture)
    ctx.generateMipmap(ctx.TEXTURE_2D_ARRAY)
    mipmapsStale = false
    lastMipmaps = now
  }
}

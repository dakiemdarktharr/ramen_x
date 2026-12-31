import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Pack } from '../shop.ts'
import { bowl, broth, topping } from './food.ts'
import { join, painted } from './kit.ts'
import { bowlPaths, CUTS, tubes } from './noodles.ts'

export const FOV = 20
/** One renderer, one light and one camera for everything, measured in CSS pixels. */
export function studio(canvas: HTMLCanvasElement, keep = false) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep })
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1
  const scene = new THREE.Scene(); scene.environmentIntensity = 0.42
  const room = () => { const pm = new THREE.PMREMGenerator(gl); scene.environment?.dispose(); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose() }
  room(); canvas.addEventListener('webglcontextrestored', room) // the reflections were drawn on the graphics card, so they are lost with it
  const key = new THREE.DirectionalLight('#fff1df', 2.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = 1.6; key.shadow.bias = -0.0005
  scene.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#ffd9c2', 0.7))
  const cam = new THREE.PerspectiveCamera(FOV, 1, 10, 9000)
  const frame = (w: number, h: number) => {
    cam.aspect = w / h; cam.position.set(0, 0, h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))); cam.far = cam.position.z + 3000; cam.near = Math.max(10, cam.position.z - 1600); cam.updateProjectionMatrix()
    const c = key.shadow.camera, r = Math.max(w, h) * 0.6; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 10; c.far = 5000; c.updateProjectionMatrix()
  }
  const light = (x: number, y: number) => { key.target.position.set(x, y, 0); key.position.set(x - 760, y + 1500, 1150) }
  light(0, 0)
  return { gl, scene, cam, key, frame, light }
}

export const paint = painted(), gloss = painted({ clearcoat: 0.5, clearcoatRoughness: 0.2 })
const geo = new Map<string, THREE.BufferGeometry>()
export const once = (k: string, make: () => THREE.BufferGeometry) => { let g = geo.get(k); if (!g) geo.set(k, (g = make())); return g }
export const solid = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }

export const noodleGeo = (p: Pack) => once(`noodles:${p.cut}`, () => { const c = CUTS[p.cut]; return tubes(bowlPaths(p.cut), c.w, c.h) })
export const brothGeo = (p: Pack) => once(`broth:${p.id}`, () => broth(p))
export const toppingGeo = (p: Pack) => once(`top:${p.id}`, () => join(p.toppings.map((t, i) => topping(t, i))))
let outerMat: THREE.Material | null = null
export function emptyBowl() {
  const b = bowl(), g = new THREE.Group(); outerMat ??= new THREE.MeshPhysicalMaterial({ map: b.map, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.15 })
  g.add(solid(b.inner, gloss), solid(b.outer, outerMat)); return g
}
export function fullBowl(p: Pack) {
  const g = new THREE.Group(), b = emptyBowl(), soup = solid(brothGeo(p), gloss); soup.castShadow = false
  g.add(b, soup, solid(noodleGeo(p), paint), solid(toppingGeo(p), paint)); return g
}

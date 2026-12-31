import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Paint = string | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)
const cache = new Map<string, THREE.Color>()
export const col = (hex: string) => { let c = cache.get(hex); if (!c) cache.set(hex, (c = new THREE.Color(hex))); return c }
export const mix = (a: string, b: string, t: number) => col(a).clone().lerp(col(b), THREE.MathUtils.clamp(t, 0, 1))
export const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** One frame of something that was pushed and rolls to a stop. `v` is the push per sixtieth of a second. It rolls equally far at any frame rate. */
export const roll = (v: number, dt: number) => { const left = Math.exp(-dt * 3.2); return { by: (v * 60 * (1 - left)) / 3.2, v: v * left } }

const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t)
  const u = f(x - X), v = f(y - Y), w = f(z - Z), L = THREE.MathUtils.lerp
  const c = (i: number, j: number, k: number) => hash(X + i, Y + j, Z + k)
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w)
}
/** Moves every vertex. */
export function bend(g: THREE.BufferGeometry, fn: (p: THREE.Vector3) => void) {
  const a = g.attributes.position, p = new THREE.Vector3()
  for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); fn(p); a.setXYZ(i, p.x, p.y, p.z) }
  g.computeVertexNormals()
  return g
}
/** Joins the normals where a shape meets itself, so no seam shows. */
export function weld(g: THREE.BufferGeometry) {
  const a = g.attributes.position, n = g.attributes.normal, m = new Map<string, THREE.Vector3>(), key = (i: number) => `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`
  for (let i = 0; i < a.count; i++) { const k = key(i), v = m.get(k) ?? new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v) }
  for (let i = 0; i < a.count; i++) { const v = m.get(key(i))!.clone().normalize(); n.setXYZ(i, v.x, v.y, v.z) }
  return g
}
type V3 = [number, number, number]
export interface Place { at?: V3; turn?: V3; size?: number | V3 }
/** One painted piece, ready to be merged. Colour and roughness live on the vertices, so a whole bowl is a few draw calls. */
export function part(g: THREE.BufferGeometry, paint: Paint, rough = 0.5, place: Place = {}) {
  const q = g.index ? g.toNonIndexed() : g.clone(), pos = q.attributes.position, nor = q.attributes.normal
  const c = new Float32Array(pos.count * 3), r = new Float32Array(pos.count), p = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    let k: THREE.Color
    if (typeof paint === 'string') k = col(paint); else { p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i); k = paint(p, n) }
    c.set([k.r, k.g, k.b], i * 3); r[i] = rough
  }
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k)
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setAttribute('aRough', new THREE.BufferAttribute(r, 1))
  return put(q, place)
}
export function put(g: THREE.BufferGeometry, place: Place) {
  const s = place.size ?? 1
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(place.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.turn ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)))
}
export const join = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); if (!g) throw new Error('merge failed'); return g }

/** A disc made of rings, so colour can change across it. Lies flat, facing up. `edge` bends the outline. */
export function disc(rings: number, seg: number, edge: (a: number) => number = () => 1) {
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, r = (i / rings) * edge(a); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r) }
  const w = seg + 1
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
/** A slice: a disc with a rounded rim and a flat back. */
export function slice(rings: number, seg: number, thick: number, edge: (a: number) => number = () => 1) {
  const top = disc(rings, seg, edge); bend(top, p => { const r = Math.hypot(p.x, p.z) / edge(Math.atan2(p.z, p.x)); p.y = thick / 2 * (1 - smooth(0.9, 1, r) * 0.45) })
  const low = disc(4, seg, edge); bend(low, p => { p.y = -thick / 2; p.z *= -1 })
  const pos: number[] = [], idx: number[] = []
  for (let k = 0; k <= 3; k++) for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, t = k / 3, e = edge(a) * (1 + Math.sin(t * Math.PI) * 0.025); pos.push(Math.cos(a) * e, thick * (0.275 - t * 0.775), Math.sin(a) * e) }
  const w = seg + 1; for (let k = 0; k < 3; k++) for (let j = 0; j < seg; j++) { const a = k * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  const rim = new THREE.BufferGeometry(); rim.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rim.setIndex(idx); rim.computeVertexNormals()
  return { top, low, rim }
}
/** A leaf that starts at the origin, grows along +y and curls towards +z. */
export function leaf(len: number, wide: number, curl: number) {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10); g.translate(0, 0.5, 0)
  return bend(g, p => { const t = p.y, w = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08) ** 0.7) * wide, x = p.x * w; p.set(x, t * len * (1 - curl * 0.25 * t), curl * len * t * t - Math.abs(x) * 0.5) })
}
/** The shared painted material. */
export function painted(opts: THREE.MeshPhysicalMaterialParameters = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRough; varying float vRough;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = aRough;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRough;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRough;')
  }
  return m
}

import * as THREE from 'three'
import { logoLines } from '../glyph.ts'
import type { Pack } from '../shop.ts'
import { bend, noise, smooth } from './kit.ts'

export const PACK_H = 1.34
const W = 900, H = 1206
export function drawLogo(x: CanvasRenderingContext2D, left: number, base: number, unit: number, colour: string, strands = 4) {
  x.strokeStyle = colour; x.lineWidth = unit * (0.34 / strands) * 0.8; x.lineCap = 'round'; x.lineJoin = 'round'
  for (const l of logoLines(strands)) { x.beginPath(); l.forEach(([a, b], i) => (i ? x.lineTo(left + a * unit, base - b * unit) : x.moveTo(left + a * unit, base - b * unit))); x.stroke() }
}
function burst(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, points: number, colour: string, deep = 0.82) {
  x.fillStyle = colour; x.beginPath(); for (let i = 0; i < points * 2; i++) { const a = (i / points) * Math.PI, q = i % 2 ? r * deep : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q) } x.fill()
}
function chilli(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, colour: string) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = colour; x.beginPath(); x.moveTo(-10, -22); x.bezierCurveTo(12, -24, 18, -2, 6, 14); x.bezierCurveTo(-2, 25, -14, 30, -22, 28); x.bezierCurveTo(-8, 18, -12, 2, -16, -10); x.closePath(); x.fill(); x.lineWidth = 5; x.strokeStyle = colour; x.lineCap = 'round'; x.beginPath(); x.moveTo(-6, -22); x.quadraticCurveTo(-8, -33, 2, -38); x.stroke(); x.restore()
}
/** Prints the front of a packet. `photo` is the finished bowl on a clear ground. */
export function printPack(p: Pack, photo: CanvasImageSource | null) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!
  x.fillStyle = p.pack; x.fillRect(0, 0, W, H)
  burst(x, 470, 930, 560, 30, p.accent, 0.86)
  x.textBaseline = 'alphabetic'; x.fillStyle = p.print
  if (photo) x.drawImage(photo, 10, 545, 880, 660)
  let y = 366; const size = (t: string, w: number) => { x.font = '100px "Gasoek One"'; return Math.min(166, (w / x.measureText(t).width) * 100) }
  const s = Math.min(...p.lines.map(l => size(l, 780)))
  for (const l of p.lines) { x.font = `${s}px "Gasoek One"`; x.strokeStyle = p.pack; x.lineWidth = s * 0.12; x.lineJoin = 'round'; x.strokeText(l, 58, y); x.fillText(l, 58, y); y += s * 0.86 }
  drawLogo(x, 74, 184, 44, p.print)
  x.font = '600 34px "Wix Madefor Text Variable"'; x.textAlign = 'right'; x.fillText(`${p.grams} g`, W - 62, 158); x.fillText('3 minutes', W - 62, 204); x.textAlign = 'left'
  for (let i = 0; i < p.heat; i++) chilli(x, 372 + i * 56, 172, 1.15, p.id === 'lemongrass-beef' ? p.accent : p.print)
  // crimped seals
  for (const [a, b] of [[0, 78], [H - 78, H]]) { x.fillStyle = p.pack; x.fillRect(0, a, W, b - a); for (let i = 0; i < W; i += 12) { x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(i, a, 4, b - a); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(i + 6, a, 4, b - a) } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
let shape: THREE.BufferGeometry | null = null
/** A sealed plastic packet, 1 wide, standing on y = 0. */
export function packGeometry() {
  if (shape) return shape
  const make = (dir: 1 | -1) => {
    const g = new THREE.PlaneGeometry(1, PACK_H, 60, 72)
    bend(g, p => {
      const u = Math.abs(p.x) * 2, v = Math.abs(p.y) / (PACK_H / 2), seal = smooth(0.87, 0.8, v), row = v > 0.999
      const puff = Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.55) * Math.pow(Math.max(0, 1 - Math.pow(v / 0.87, 3.2)), 0.6) * 0.19
      const near = smooth(0.45, 0.85, v) * seal, crease = (Math.abs(noise(p.x * 9 + dir * 4 + 20, p.y * 1.6, dir)) - 0.5) * 0.085 * near + (noise(p.x * 3 + 7, p.y * 3, dir * 2) - 0.5) * 0.03 * seal
      p.z = dir * (0.004 + puff + crease * Math.min(1, puff * 14))
      if (row) p.y += Math.sign(p.y) * (Math.round((p.x + 0.5) * 60) % 2 ? 0.02 : -0.004)
      p.x *= 1 - 0.045 * (1 - v * v) * u
    })
    if (dir < 0) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a) } g.computeVertexNormals() }
    return g
  }
  const f = make(1), b = make(-1), n = f.attributes.position.count, g = new THREE.BufferGeometry()
  const cat = (k: string, s: number) => { const a = new Float32Array(n * 2 * s); a.set(f.attributes[k].array as Float32Array, 0); a.set(b.attributes[k].array as Float32Array, n * s); g.setAttribute(k, new THREE.BufferAttribute(a, s)) }
  cat('position', 3); cat('normal', 3); cat('uv', 2)
  const fi = Array.from(f.index!.array), bi = Array.from(b.index!.array, i => i + n); g.setIndex([...fi, ...bi]); g.addGroup(0, fi.length, 0); g.addGroup(fi.length, bi.length, 1); g.translate(0, PACK_H / 2, 0)
  return (shape = g)
}
export function packMaterials(p: Pack, print: THREE.Texture) {
  const o = { roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.25 }
  return [new THREE.MeshPhysicalMaterial({ map: print, ...o }), new THREE.MeshPhysicalMaterial({ color: p.pack, ...o })]
}

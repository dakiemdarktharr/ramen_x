import * as THREE from 'three'
import { once } from './look.ts'
import { drawLogo } from './pack.ts'

export const CARTON = { w: 3.45, d: 1.95, h: 1.42, cols: 3, rows: 4 }
/** Where the nth packet stands: front row first. */
export const slot = (i: number) => ({ x: ((i % CARTON.cols) - 1) * 1.1, z: CARTON.d / 2 - 0.3 - Math.floor(i / CARTON.cols) * 0.44 })
/** Shared by every box, so visiting the cart again adds nothing to the graphics card. */
let made: { card: THREE.Material; inside: THREE.Material; print: THREE.Material; band: THREE.Material } | null = null
function materials() {
  if (made) return made
  const c = document.createElement('canvas'); c.width = 1380; c.height = 568; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 1380, 568); drawLogo(x, 420, 372, 112, '#dd2410', 5)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
  return (made = { card: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 }), inside: new THREE.MeshStandardMaterial({ color: '#e9b98a', roughness: 0.85 }), print: new THREE.MeshStandardMaterial({ map, roughness: 0.72 }), band: new THREE.MeshStandardMaterial({ color: '#dd2410', roughness: 0.3 }) })
}
/** An open delivery box. `shut` 0 is open, 1 is closed and taped. */
export function buildCarton() {
  const { w, d, h } = CARTON, t = 0.045, g = new THREE.Group(), { card, inside, print, band } = materials()
  const wall = (sx: number, sy: number, sz: number, mats: THREE.Material | THREE.Material[]) => { const m = new THREE.Mesh(once(`card:${sx}:${sy}:${sz}`, () => new THREE.BoxGeometry(sx, sy, sz)), mats); m.castShadow = m.receiveShadow = true; return m }
  const front = wall(w, h, t, [card, card, card, card, print, inside]); front.position.set(0, h / 2, d / 2)
  const back = wall(w, h, t, [card, card, card, card, inside, card]); back.position.set(0, h / 2, -d / 2)
  const left = wall(t, h, d, [inside, card, card, card, card, card]); left.position.set(-w / 2, h / 2, 0)
  const right = wall(t, h, d, [card, inside, card, card, card, card]); right.position.set(w / 2, h / 2, 0)
  const floor = wall(w, t, d, inside); floor.position.y = t / 2
  g.add(front, back, left, right, floor)
  const flap = (sx: number, sz: number, px: number, pz: number, axis: 'x' | 'z', dir: number) => {
    const hinge = new THREE.Group(), m = wall(sx, t * 0.8, sz, [card, card, card, inside, card, card]); m.position.set(axis === 'z' ? (-dir * sx) / 2 : 0, 0, axis === 'x' ? (-dir * sz) / 2 : 0); hinge.position.set(px, h, pz); hinge.add(m); g.add(hinge); return { hinge, axis, dir }
  }
  const flaps = [flap(d * 0.5, d - 0.06, w / 2, 0, 'z', 1), flap(d * 0.5, d - 0.06, -w / 2, 0, 'z', -1), flap(w, d / 2 - 0.01, 0, -d / 2, 'x', -1), flap(w, d / 2 - 0.01, 0, d / 2, 'x', 1)]
  const tape = wall(w * 1.004, 0.006, 0.3, band); tape.position.set(0, h + 0.07, 0); tape.castShadow = false; g.add(tape)
  const shut = (k: number) => {
    flaps.forEach((f, i) => { const start = i < 2 ? 0 : 0.28, q = THREE.MathUtils.smoothstep(k, start, start + 0.45), open = i < 2 ? 2.35 : i === 2 ? 2.0 : 2.75, a = open * (1 - q); f.hinge.position.y = h + (i < 2 ? 0 : 0.02); if (f.axis === 'z') f.hinge.rotation.z = -f.dir * a; else f.hinge.rotation.x = f.dir * a })
    const q = THREE.MathUtils.smoothstep(k, 0.76, 1); tape.visible = q > 0.001; tape.scale.x = Math.max(0.001, q); tape.position.x = (-(1 - q) * w) / 2
  }
  shut(0)
  return { group: g, shut }
}

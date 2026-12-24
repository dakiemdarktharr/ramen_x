import * as THREE from 'three'
import type { Pack, Topping } from '../shop.ts'
import { bend, col, disc, join, leaf, mix, noise, part, put, seeded, slice, smooth, weld, type Paint, type Place } from './kit.ts'

type G = THREE.BufferGeometry
const ball = (r = 1, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h)
const cooked = (g: { top: G; low: G; rim: G }, top: Paint, side: Paint, rough: number) => join([part(g.top, top, rough), part(g.low, side, rough), part(g.rim, side, rough)])
const polar = (p: THREE.Vector3) => [Math.hypot(p.x, p.z), Math.atan2(p.z, p.x)] as const

const rounded = (x: number, y: number, z: number, r: number, wob = 0) => { const g = new THREE.BoxGeometry(x, y, z, 10, 8, 10); return weld(bend(g, p => { const q = p.clone(), hx = x / 2 - r, hy = y / 2 - r, hz = z / 2 - r, c = new THREE.Vector3(THREE.MathUtils.clamp(q.x, -hx, hx), THREE.MathUtils.clamp(q.y, -hy, hy), THREE.MathUtils.clamp(q.z, -hz, hz)); q.sub(c); if (q.lengthSq()) q.setLength(r); p.copy(c.add(q)); if (wob) p.multiplyScalar(1 + (noise(p.x * 6 + 3, p.y * 6, p.z * 6) - 0.5) * wob) })) }

function egg() {
  const e = (a: number) => 1 + 0.16 * Math.cos(a)
  const face = bend(disc(44, 72, e), p => { const [r] = polar(p); p.y = r < 0.56 ? 0.05 * Math.sqrt(Math.max(0, 1 - (r / 0.56) ** 2)) + 0.01 : 0.012 * (1 - smooth(0.9, 1.1, r)) })
  const back = bend(disc(18, 56, e), p => { const [r, a] = polar(p), k = Math.min(1, r / e(a)); p.y = -0.86 * Math.sqrt(Math.max(0, 1 - k * k)); p.z *= -1 })
  return join([
    part(face, (p) => { const [r, a] = polar(p), e1 = 0.55 + 0.012 * Math.sin(a * 2); return mix('#f25a00', '#ff9d0a', smooth(0.15, e1, r) * 0.9 + noise(p.x * 5, 1, p.z * 5) * 0.2).lerp(mix('#fff0d8', '#c98343', smooth(e(a) - 0.1, e(a), r)), smooth(e1 - 0.02, e1 + 0.03, r)) }, 0.2),
    part(back, p => mix('#d9a066', '#b9753a', noise(p.x * 3, p.y * 3, p.z * 3)), 0.35),
  ])
}
function pork() {
  const g = slice(34, 72, 0.13, a => 1 + 0.05 * Math.sin(a * 2 + 1) + 0.025 * Math.sin(a * 5))
  const face: Paint = p => {
    const [r, a] = polar(p), w = (noise(p.x * 4, 2, p.z * 4) - 0.5) * 0.16, spiral = (r + w - (a + Math.PI) / (Math.PI * 2) * 0.3) / 0.3, f = spiral - Math.floor(spiral)
    const fat = smooth(0.0, 0.1, f) * (1 - smooth(0.26, 0.4, f)), meat = mix('#b8674a', '#dd9a78', noise(p.x * 14, 5, p.z * 14))
    const c = meat.lerp(col('#ffe6cf'), fat * 0.9); return c.lerp(col('#5e2510'), smooth(0.86, 1.02, r) * 0.9).lerp(col('#7a3216'), smooth(0.66, 0.86, noise(p.x * 5 + 7, 9, p.z * 5)) * 0.45)
  }
  const s = cooked(g, face, '#6d2c14', 0.3)
  return s
}
function beef() {
  const out: G[] = [], rnd = seeded(3)
  for (let k = 0; k < 6; k++) {
    const g = new THREE.PlaneGeometry(1, 0.62, 30, 16), s = rnd() * 9
    bend(g, p => { const x = p.x, y = p.y, e = 1 - 0.18 * noise(x * 3, s, 1); const X = x * e, Y = y * (1 - x * x * 0.7) * e; p.set(X * 0.9, 0.09 * Math.sin(x * 8 + s) + 0.05 * Math.sin(y * 7 + s * 2) + 0.05, Y) })
    out.push(part(g, p => { const m = noise(p.x * 9 + s, 2, p.z * 22), c = mix('#8e4a35', '#c98068', noise(p.x * 5, s, p.z * 6)); return c.lerp(col('#f7d9c4'), smooth(0.62, 0.78, m) * 0.85) }, 0.36, { at: [(k % 3 - 1) * 0.4 + rnd() * 0.1, 0.05 + Math.floor(k / 3) * 0.1 + k * 0.02, (k < 3 ? -0.2 : 0.2)], turn: [0.1, rnd() * 1.4 - 0.7, 0.14 * (rnd() - 0.5)] }))
  }
  return join(out)
}
function fishcake() {
  const g = slice(30, 96, 0.16, a => 1 + 0.055 * Math.cos(a * 14))
  return cooked(g, p => { const [r, a] = polar(p), s = (r - (a + Math.PI) / (Math.PI * 2) * 0.34) / 0.34, f = s - Math.floor(s), on = r > 0.12 && r < 0.72 ? smooth(0.12, 0.2, f) * (1 - smooth(0.52, 0.6, f)) : 0; return mix('#fffaf4', '#ff4f86', on) }, '#fff6ef', 0.4)
}
function nori() {
  const g = new THREE.PlaneGeometry(1, 1.25, 26, 30)
  bend(g, p => { p.z = 0.1 * p.x * p.x * 2 + 0.05 * Math.sin(p.y * 3) + (noise(p.x * 22, p.y * 22, 0) - 0.5) * 0.022 })
  return join([part(g, p => mix('#0b1f16', '#2d5238', noise(p.x * 26, p.y * 30, 3) * 0.75 + (noise(p.x * 4, p.y * 4, 8) - 0.5) * 0.4), 0.42)])
}
function ring(r: number, thick: number, tall: number, out: string, inn: string) {
  const g = new THREE.LatheGeometry([new THREE.Vector2(r - thick, 0), new THREE.Vector2(r - thick, tall), new THREE.Vector2(r - thick * 0.5, tall * 1.08), new THREE.Vector2(r, tall), new THREE.Vector2(r, 0)], 16)
  return part(g, p => (Math.hypot(p.x, p.z) > r - thick * 0.4 ? col(out) : col(inn)), 0.4)
}
const heap = (x: number, z: number) => 0.2 * (1 - (x * x + z * z) * 0.8)
function scatter(seed: number, n: number, cx: number, cz: number, spread: number, make: (i: number, rnd: () => number) => G) {
  const rnd = seeded(seed), out: G[] = []
  for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * spread, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.8, g = make(i, rnd); out.push(put(g, { at: [x, heap(x, z) + 0.05 + (1 - r / spread) * 0.07 * rnd(), z], turn: [(rnd() - 0.5) * 1.3, rnd() * 6, (rnd() - 0.5) * 1.3] })) }
  return join(out)
}
function tofu() { return part(rounded(0.42, 0.3, 0.42, 0.09, 0.12), p => mix('#e7a24a', '#b86a1c', noise(p.x * 9, p.y * 9, p.z * 9) * 1.1), 0.7) }
function shiitake() {
  const cap = new THREE.SphereGeometry(1, 48, 26, 0, Math.PI * 2, 0, Math.PI * 0.58)
  bend(cap, p => { const r = Math.hypot(p.x, p.z); p.y = p.y * 0.55 - 0.06 * smooth(0.8, 1, r); p.multiplyScalar(1 + (noise(p.x * 3, 1, p.z * 3) - 0.5) * 0.06); const cut = Math.min(...[0, 1.047, 2.094].map(a => Math.abs(p.x * Math.sin(a) - p.z * Math.cos(a)))); if (r < 0.68) p.y -= 0.12 * (1 - smooth(0.03, 0.13, cut)) })
  return join([part(weld(cap), p => { const r = Math.hypot(p.x, p.z), cut = Math.min(...[0, 1.047, 2.094].map(a => Math.abs(p.x * Math.sin(a) - p.z * Math.cos(a)))); const c = mix('#5a2b12', '#8a4a22', noise(p.x * 5, 3, p.z * 5)).lerp(col('#3c1a0a'), smooth(0.7, 1, r) * 0.6); return r < 0.7 ? c.lerp(col('#f3dcb6'), 1 - smooth(0.05, 0.13, cut)) : c }, 0.34), part(bend(disc(10, 48), p => { p.y = -0.08 }), '#e8cfa8', 0.7)])
}
function lime() {
  const g = slice(28, 80, 0.14)
  return cooked(g, p => { const [r, a] = polar(p), s = Math.abs(((a / (Math.PI * 2) * 9) % 1 + 1) % 1 - 0.5), line = smooth(0.42, 0.47, s) * smooth(0.05, 0.2, r); if (r > 0.93) return col('#3f9a1f'); if (r > 0.83) return col('#f3f8d0'); return mix('#b4dc3c', '#d8ef78', noise(p.x * 12, 0, p.z * 12)).lerp(col('#f6fbd8'), Math.max(line, 1 - smooth(0.04, 0.1, r))) }, '#3b8f1c', 0.25)
}
function tomato() {
  const flesh: Paint = p => { const r = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x), seed = r > 0.42 && r < 0.8 && Math.abs(Math.sin(a * 2.5)) > 0.3; return r > 0.86 ? col('#d92413') : seed ? mix('#ff9a3c', '#ffd27a', noise(p.x * 13, p.y * 13, 1)) : mix('#f4553a', '#ff7f5e', noise(p.x * 5, p.y * 5, 2)) }
  const face = () => new THREE.RingGeometry(0.001, 1, 48, 16), W = Math.PI * 0.42
  return join([part(new THREE.SphereGeometry(1, 24, 28, 0, W), '#d2200f', 0.16), part(face(), flesh, 0.2, { turn: [0, Math.PI, 0] }), part(face(), flesh, 0.2, { turn: [0, -Math.PI + Math.PI - W + Math.PI, 0] })])
}
function crab() {
  const g = new THREE.CylinderGeometry(0.15, 0.15, 1.05, 22, 16); g.rotateZ(Math.PI / 2)
  bend(g, p => { p.multiplyScalar(1); p.y *= 0.86; const s = (noise(p.x * 1.5, p.y * 20, p.z * 20) - 0.5) * 0.02; p.y += s; p.z += s })
  return part(weld(g), p => mix('#fff1e6', '#ee2f18', smooth(-0.03, 0.03, p.y - 0.01 + (noise(p.x * 7, 0, p.z * 14) - 0.5) * 0.08)), 0.38)
}
const LAY: Record<string, Place> = {}
/** Puts one topping where a cook would, on a bowl whose broth is at y = 0. `slot` keeps two bowls from looking alike. */
export function topping(t: Topping, i: number): G {
  switch (t) {
    case 'egg': return join([put(egg(), { at: [0.5, 0.27, 0.42], turn: [0.38, 0.5, -0.2], size: 0.31 }), put(egg(), { at: [0.02, 0.28, 0.62], turn: [0.45, -0.5, 0.05], size: 0.31 })])
    case 'pork': return join([put(pork(), { at: [-0.5, 0.24, 0.2], turn: [0.3, 0.4, 0.16], size: 0.42 }), put(pork(), { at: [-0.32, 0.31, -0.26], turn: [0.34, 2, 0.08], size: 0.42 })])
    case 'beef': return put(beef(), { at: [-0.4, 0.2, 0.18], turn: [0.12, 0.5, 0.05], size: 0.72 })
    case 'fishcake': return join([put(fishcake(), { at: [-0.56, 0.27, 0.36], turn: [0.45, 0.4, 0.2], size: 0.27 }), put(fishcake(), { at: [-0.7, 0.28, -0.1], turn: [0.4, 1.4, 0.3], size: 0.27 })])
    case 'nori': return join([0, 1].map(k => put(nori(), { at: [0.44 + k * 0.18, 0.5, -0.66 + k * 0.12], turn: [-0.26, -0.42 - k * 0.12, -0.1 - k * 0.12], size: 0.66 })))
    case 'scallion': return scatter(11 + i * 5, i ? 44 : 34, i ? 0.02 : 0.08, i ? 0.12 : 0, i ? 0.6 : 0.3, (_, r) => { const s = 0.045 + r() * 0.03; return ring(s, 0.016, 0.05, r() > 0.3 ? '#3f9b2f' : '#8cc63f', '#d7ef9a') })
    case 'corn': return scatter(8, 64, -0.05, -0.34, 0.46, (_, r) => part(bend(ball(0.062, 12, 9), p => { p.x *= 1 - p.y * 4; p.z *= 0.72; p.y *= 1.12 }), mix('#ffc400', '#ffe04a', r()).getStyle(), 0.22))
    case 'butter': return join([part(rounded(0.36, 0.17, 0.32, 0.045), p => mix('#ffe88a', '#fff3b8', p.y * 3 + 0.5), 0.28, { at: [0.12, 0.33, 0.02], turn: [0.16, 0.5, 0.06] }), part(slice(8, 40, 0.03, a => 1 + 0.18 * Math.sin(a * 3) + 0.1 * Math.sin(a * 5)).top, '#ffd84a', 0.08, { at: [0.13, 0.235, 0.06], turn: [0.12, 0, 0], size: [0.32, 1, 0.27] })])
    case 'bamboo': return join([0, 1, 2, 3, 4].map(k => part(rounded(0.62, 0.075, 0.13, 0.03, 0.08), p => mix('#c98a3a', '#eebf73', noise(p.x * 3, p.y * 5, p.z * 40)), 0.35, { at: [0.64 + (k % 2) * 0.05, 0.17 + k * 0.035, -0.06 - k * 0.055], turn: [0.1, 0.9 + k * 0.12, -0.18] })))
    case 'shiitake': return join([put(shiitake(), { at: [-0.46, 0.24, 0.32], turn: [0.35, 0.2, 0.18], size: 0.33 }), put(shiitake(), { at: [-0.62, 0.24, -0.24], turn: [0.1, 1.2, 0.3], size: 0.3 }), put(shiitake(), { at: [0.0, 0.29, 0.52], turn: [0.45, 2, -0.05], size: 0.28 })])
    case 'tofu': return join([[0.52, 0.27, 0.36, 0.4], [0.3, 0.3, 0.06, 1.1], [0.72, 0.24, 0.02, 0.2]].map(([x, y, z, a]) => put(tofu(), { at: [x, y, z], turn: [0.3, a, -0.15] })))
    case 'crab': return join([0, 1, 2].map(k => put(crab(), { at: [-0.42 + k * 0.05, 0.27 + k * 0.05, 0.34 - k * 0.26], turn: [0.25, 0.42 + k * 0.12, 0.05], size: 0.76 })))
    case 'tomato': return join([[0.12, 0.17, 0.66, -0.35], [0.56, 0.17, 0.56, 0.5], [0.02, 0.2, -0.5, 2.6]].map(([x, y, z, a]) => put(tomato(), { at: [x, y, z], turn: [-0.2, a, 1.15], size: 0.24 })))
    case 'lime': return join([put(lime(), { at: [0.6, 0.29, 0.28], turn: [0.55, 0.3, -0.25], size: 0.28 }), put(lime(), { at: [0.72, 0.33, -0.06], turn: [0.5, 0.9, -0.35], size: 0.28 })])
    case 'chilli': return scatter(21, 20, 0.12, 0.34, 0.62, (_, r) => ring(0.055 + r() * 0.02, 0.018, 0.04, '#e01b0c', '#ff8a5c'))
    case 'herbs': return join(Array.from({ length: 8 }, (_, k) => { const r = seeded(k + 9), a = k * 2.4; return part(leaf(0.26 + r() * 0.08, 0.3, 0.3), p => mix('#1c6b2a', '#58b838', p.y * 2.6 + (Math.abs(p.x) < 0.008 ? 0.5 : 0) + noise(p.x * 20, p.y * 9, 1) * 0.2), 0.38, { at: [0.1 + Math.cos(a) * 0.09, 0.27 + k * 0.012, -0.14 + Math.sin(a) * 0.09], turn: [Math.PI / 2 - 0.12 - r() * 0.3, 0, 0].map((v, i) => (i === 2 ? a : v)) as [number, number, number] }) }))
    case 'sprouts': return join(Array.from({ length: 24 }, (_, k) => { const r = seeded(k + 60), a = r() * 1.1 - 0.5, c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.28, 0, 0), new THREE.Vector3(-0.08, 0.05 * r(), 0.07 * r()), new THREE.Vector3(0.12, 0, -0.06 * r()), new THREE.Vector3(0.27, 0.04, 0)]); const at: [number, number, number] = [0.02 + (r() - 0.5) * 0.4, 0.25 + r() * 0.13, -0.52 + (r() - 0.5) * 0.3]; return join([part(new THREE.TubeGeometry(c, 14, 0.021, 7), '#fbf7e6', 0.3, { at, turn: [0, a, r() * 0.4 - 0.2] }), part(ball(0.042, 10, 8), '#f3d35c', 0.35, { at: [at[0] + 0.27 * Math.cos(a), at[1] + 0.045, at[2] - 0.27 * Math.sin(a)], size: [1.4, 0.9, 0.9] })]) }))
    case 'garlic': return scatter(33, 16, 0.1, 0.1, 0.5, () => part(slice(5, 18, 0.02).top, '#c98a2a', 0.5, { size: [0.08, 1, 0.06] }))
  }
  return LAY as never
}
/** Broth with drops of oil floating on it. */
export function broth(p: Pack) {
  const g = bend(disc(46, 110), v => { const r = Math.hypot(v.x, v.z); v.multiplyScalar(1.135); v.y = smooth(0.95, 1, r) * 0.02 + (noise(v.x * 4, 0, v.z * 4) - 0.5) * 0.012 })
  const rnd = seeded(p.id.length * 13), out = [part(g, v => { const n = noise(v.x * 3 + 5, 1, v.z * 3) * 0.6 + noise(v.x * 9, 4, v.z * 9) * 0.4; return mix(p.broth, p.oil, smooth(0.5, 0.86, n) * 0.55).lerp(col('#ffffff'), smooth(0.55, 0.2, n) * 0.03) }, 0.1)]
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = 0.62 + rnd() * 0.46, s = 0.02 + rnd() ** 2 * 0.075; out.push(part(slice(4, 20, 0.02).top, mix(p.oil, '#ffffff', rnd() * 0.12).getStyle(), 0.08, { at: [Math.cos(a) * r, 0.018, Math.sin(a) * r], size: [s, 0.8, s] })) }
  return join(out)
}

/** The Hup bowl: plain inside, noodle lines running round the outside. */
export const BOWL = { rim: 1.27, top: 0.24, foot: -0.86 }
let bowlCache: { inner: G; outer: G; map: THREE.CanvasTexture } | null = null
export function bowl() {
  if (bowlCache) return bowlCache
  const P = (a: [number, number][]) => new THREE.CatmullRomCurve3(a.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(46).map(v => new THREE.Vector2(Math.max(0, v.x), v.y))
  const outer = new THREE.LatheGeometry(P([[0.56, -0.7], [0.82, -0.62], [1.08, -0.36], [1.22, -0.02], [1.275, 0.2]]), 128)
  const inner = join([
    part(new THREE.LatheGeometry(P([[1.275, 0.2], [1.272, 0.236], [1.25, 0.246], [1.228, 0.232], [1.2, 0.1], [1.13, -0.08], [0.98, -0.34], [0.7, -0.54], [0.3, -0.62], [0, -0.63]]), 128), p => (p.y > 0.215 && p.x * p.x + p.z * p.z > 1.45 ? col('#dd2410') : col('#fffaf2')), 0.2),
    part(new THREE.LatheGeometry([[0, -0.72], [0.46, -0.72], [0.5, -0.86], [0.57, -0.86], [0.6, -0.72], [0.57, -0.69]].map(([x, y]) => new THREE.Vector2(x, y)), 96), '#dd2410', 0.3),
  ])
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d')!
  x.fillStyle = '#fffaf2'; x.fillRect(0, 0, 2048, 512); x.strokeStyle = '#dd2410'; x.lineWidth = 15; x.lineCap = 'round'
  for (let k = 0; k < 5; k++) { x.beginPath(); for (let i = -20; i <= 2068; i += 6) { const a = (i / 2048) * Math.PI * 2, y = 292 - k * 29 + Math.sin(a * 6) * 44; if (i < 0) x.moveTo(i, y); else x.lineTo(i, y) } x.stroke() }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8
  return (bowlCache = { inner, outer, map })
}
export function chopsticks() {
  const one = (z: number, y: number, a: number) => {
    const g = new THREE.CylinderGeometry(0.05, 0.022, 2.9, 16, 60); bend(g, p => { const t = (p.y + 1.45) / 2.9, k = t > 0.6 ? smooth(0.6, 0.75, t) : 0, r = Math.hypot(p.x, p.z); if (r > 1e-4 && k) { const s = 0.05 / Math.max(Math.abs(p.x), Math.abs(p.z)); p.x = THREE.MathUtils.lerp(p.x, p.x * s, k * 0.7); p.z = THREE.MathUtils.lerp(p.z, p.z * s, k * 0.7) } if (t < 0.13) { const s = 1 + 0.12 * Math.sin(t * 380); p.x *= s; p.z *= s } }); g.rotateZ(-Math.PI / 2)
    return part(g, p => (p.x > 1.16 ? col('#ffd45c') : p.x > 1.1 ? col('#fffaf2') : p.x < -1.08 ? col('#32060c') : col('#dd2410')), 0.18, { at: [0, y, z], turn: [0, a, 0] })
  }
  return join([one(0.09, 0, 0.05), one(-0.09, 0.02, -0.05)])
}

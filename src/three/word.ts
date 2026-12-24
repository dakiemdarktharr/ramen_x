import * as THREE from 'three'
import { STROKES, WORD } from '../glyph.ts'
import type { Cut } from '../shop.ts'
import { mix, seeded } from './kit.ts'
import { NOODLE } from './noodles.ts'

const N = 34, M = 46, SIDES = 7, HALF = 0.215
const STRANDS: Record<Cut, { n: number; w: number; h: number; wave: number; freq: number }> = {
  'Thin and straight': { n: 8, w: 0.031, h: 0.031, wave: 0, freq: 0 },
  'Wavy': { n: 6, w: 0.038, h: 0.034, wave: 0.03, freq: 34 },
  'Wide and flat': { n: 4, w: 0.062, h: 0.022, wave: 0.01, freq: 9 },
  'Thick and round': { n: 5, w: 0.05, h: 0.05, wave: 0, freq: 0 },
}
const MAX = 8, BEND = 7 // how many points either side of the pointer bend with it
interface Bundle { rest: THREE.Vector2[]; normal: THREE.Vector2[]; off: Float32Array; vel: Float32Array; rooted: boolean; after: number }

/** Noodles that rise out of the bowl and spell the name. They can be plucked and pulled. */
export class NoodleWord {
  readonly mesh: THREE.Mesh
  private bundles: Bundle[]
  private pos: Float32Array; private nor: Float32Array; private cols: Float32Array
  private cut: Cut = 'Thin and straight'
  private grab: { b: number; i: number } | null = null; private gx = 0; private gy = 0
  energy = 0
  constructor(mat: THREE.Material) {
    this.bundles = STROKES.map((s, k) => {
      const pts: THREE.Vector3[] = []
      if (s.root) { const [x, y] = s.root, [a, b] = s.line[0]; pts.push(new THREE.Vector3(x, y, 0), new THREE.Vector3(x + (a - x) * 0.35, y + (b - y) * 0.3, 0), new THREE.Vector3(x + (a - x) * 0.86, y + (b - y) * 0.68, 0)) }
      const flat = s.line.map(([x, y]) => new THREE.Vector3(x, y, 0)); pts.push(...flat)
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 400
      const rest: THREE.Vector2[] = [], normal: THREE.Vector2[] = []
      for (let i = 0; i < N; i++) { const p = c.getPointAt(i / (N - 1)), t = c.getTangentAt(i / (N - 1)); rest.push(new THREE.Vector2(p.x, p.y)); normal.push(new THREE.Vector2(-t.y, t.x)) }
      return { rest, normal, off: new Float32Array(N * 3), vel: new Float32Array(N * 3), rooted: !!s.root, after: k === 2 ? 3 : k === 5 ? 4 : -1 }
    })
    const V = this.bundles.length * MAX * M * SIDES, idx: number[] = []
    this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3); this.cols = new Float32Array(V * 3)
    for (let k = 0; k < this.bundles.length * MAX; k++) for (let i = 0; i < M - 1; i++) for (let j = 0; j < SIDES; j++) { const b = (k * M + i) * SIDES, j2 = (j + 1) % SIDES; idx.push(b + j, b + j2, b + SIDES + j, b + j2, b + SIDES + j2, b + SIDES + j) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.cols, 3)); g.setAttribute('aRough', new THREE.BufferAttribute(new Float32Array(V).fill(0.26), 1)); g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false
    this.setCut(this.cut)
  }
  setCut(cut: Cut) {
    this.cut = cut; const rnd = seeded(3)
    for (let k = 0; k < this.bundles.length * MAX; k++) { const c = mix(NOODLE, '#ffe9a6', rnd() * 0.75); for (let i = 0; i < M * SIDES; i++) this.cols.set([c.r, c.g, c.b], (k * M * SIDES + i) * 3) }
    this.mesh.geometry.attributes.color.needsUpdate = true
  }
  /** Nearest point of the word to a place, in word units. */
  near(x: number, y: number) {
    let best = { b: 0, i: 0, d: 1e9 }
    this.bundles.forEach((B, b) => { for (let i = 3; i < N; i++) { const d = Math.hypot(B.rest[i].x + B.off[i * 3] - x, B.rest[i].y + B.off[i * 3 + 1] - y); if (d < best.d) best = { b, i, d } } })
    return best
  }
  hold(x: number, y: number) { const n = this.near(x, y); if (n.d > 0.42) return false; this.grab = n; this.gx = x - this.bundles[n.b].rest[n.i].x; this.gy = y - this.bundles[n.b].rest[n.i].y; return true }
  get held() { return !!this.grab }
  drag(x: number, y: number) {
    const g = this.grab; if (!g) return
    const B = this.bundles[g.b]; let dx = x - B.rest[g.i].x, dy = y - B.rest[g.i].y; const l = Math.hypot(dx, dy), m = 1.5; if (l > m) { const k = (m + Math.log1p(l - m) * 0.35) / l; dx *= k; dy *= k }
    this.gx = dx; this.gy = dy; this.energy = 1
  }
  drop() { this.grab = null }
  still() { this.grab = null; for (const B of this.bundles) { B.off.fill(0); B.vel.fill(0) } this.energy = 0 }
  /** A pointer brushing past pushes the noodles it touches. */
  brush(x: number, y: number, vx: number, vy: number) {
    this.bundles.forEach(B => { for (let i = 2; i < N; i++) { const d = Math.hypot(B.rest[i].x + B.off[i * 3] - x, B.rest[i].y + B.off[i * 3 + 1] - y); if (d < 0.4) { const k = (1 - d / 0.4) * 0.5; B.vel[i * 3] += THREE.MathUtils.clamp(vx, -9, 9) * k; B.vel[i * 3 + 1] += THREE.MathUtils.clamp(vy, -9, 9) * k; B.vel[i * 3 + 2] += k * 1.2; this.energy = 1 } } })
  }
  kick(power: number) { this.bundles.forEach((B, b) => { for (let i = 4; i < N; i++) { const t = i / N; B.vel[i * 3] += Math.sin(b * 2.1 + t * 5) * power * t; B.vel[i * 3 + 1] += power * 0.7 * t } }); this.energy = 1 }
  step(dt: number) {
    const sub = 3, h = Math.min(dt, 1 / 30) / sub; let e = 0
    const g = this.grab, pinned = (b: number, i: number) => !!g && g.b === b && i >= g.i - BEND && i <= g.i + (this.bundles[b].rooted ? N : BEND) // a loose end follows the hand
    if (g) { const { off, vel } = this.bundles[g.b], k = 1 - Math.exp(-dt * 26); for (let d = -BEND; d <= N; d++) { const n = g.i + d; if (n < 1 || n >= N || !pinned(g.b, n)) continue; const w = d > 0 && this.bundles[g.b].rooted ? 1 - 0.25 * Math.min(1, d / 10) : 0.5 + 0.5 * Math.cos((d / (BEND + 1)) * Math.PI); off[n * 3] += (this.gx * w - off[n * 3]) * k; off[n * 3 + 1] += (this.gy * w - off[n * 3 + 1]) * k; off[n * 3 + 2] += (0.25 * w - off[n * 3 + 2]) * k; vel[n * 3] = vel[n * 3 + 1] = vel[n * 3 + 2] = 0 } }
    for (let q = 0; q < sub; q++) this.bundles.forEach((B, b) => {
      const { off, vel } = B
      for (let i = 0; i < N; i++) {
        if (i === 0 && B.rooted) continue
        if (pinned(b, i)) continue
        for (let c = 0; c < 3; c++) { const o = i * 3 + c, l = i ? off[o - 3] : off[o], r = i < N - 1 ? off[o + 3] : off[o]; const vl = i ? vel[o - 3] : vel[o], vr = i < N - 1 ? vel[o + 3] : vel[o]; vel[o] += (-off[o] * 74 + (l + r - 2 * off[o]) * 1500 + (vl + vr - 2 * vel[o]) * 24) * h; vel[o] *= 1 - 3.1 * h }
      }
      for (let i = 0; i < N * 3; i++) { const n = (i / 3) | 0; if ((n === 0 && B.rooted) || pinned(b, n)) continue; off[i] += vel[i] * h; e = Math.max(e, Math.abs(vel[i]) * 0.2, Math.abs(off[i])) }
    })
    this.energy = this.grab ? 1 : e
  }
  /** Rebuilds the noodles. `grow` 0 is all in the bowl, 1 is the whole word. */
  build(grow: number, sway = 0) {
    const S = STRANDS[this.cut], P = this.pos, Q = this.nor; let o = 0
    const cx: number[] = new Array(M), cy: number[] = new Array(M), cz: number[] = new Array(M)
    this.bundles.forEach((B, b) => {
      const delay = B.after >= 0 ? 0.42 : (b % 4) * 0.05, g0 = THREE.MathUtils.clamp((grow - delay) / (1 - delay - (B.after >= 0 ? 0 : 0.14)), 0, 1)
      for (let k = 0; k < MAX; k++) {
        const g = g0 * (1 - 0.012 * ((k * 5) % 4)), on = k < S.n && g0 > 0.002, lane = ((k + 0.5) / S.n - 0.5) * 2 * HALF
        for (let i = 0; i < M; i++) {
          const t = (i / (M - 1)) * g, f = t * (N - 1), a = Math.min(N - 2, f | 0), u = f - a
          const root = B.rooted ? THREE.MathUtils.smoothstep(t, 0, 0.42) : 1, w = lane * (0.55 + 0.45 * root) + Math.sin(t * 5 + k * 1.9 + b) * 0.012 + (S.wave ? Math.sin(t * S.freq + k * 0.5) * S.wave * root : 0)
          const nx = B.normal[a].x * (1 - u) + B.normal[a + 1].x * u, ny = B.normal[a].y * (1 - u) + B.normal[a + 1].y * u, s = sway * t * t * 0.035 * Math.sin(b * 1.3 + sway)
          cx[i] = B.rest[a].x * (1 - u) + B.rest[a + 1].x * u + B.off[a * 3] * (1 - u) + B.off[a * 3 + 3] * u + nx * w + s
          cy[i] = B.rest[a].y * (1 - u) + B.rest[a + 1].y * u + B.off[a * 3 + 1] * (1 - u) + B.off[a * 3 + 4] * u + ny * w
          cz[i] = B.off[a * 3 + 2] * (1 - u) + B.off[a * 3 + 5] * u + Math.sin(t * 7 + k * 2.4 + b * 2) * 0.035 + (B.after >= 0 || b === 1 ? -0.05 : 0.04)
        }
        for (let i = 0; i < M; i++) {
          const p = Math.max(0, i - 1), n = Math.min(M - 1, i + 1); let tx = cx[n] - cx[p], ty = cy[n] - cy[p], tz = cz[n] - cz[p]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
          let sx = -ty, sy = tx; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl
          const ux = -tz * sy, uy = tz * sx, uz = tx * sy - ty * sx // up = tangent × side
          const cap = !on ? 0 : i === M - 1 ? 0.5 : 1
          for (let j = 0; j < SIDES; j++) {
            const c = COS[j], s = SIN[j]
            P[o] = cx[i] + (sx * c * S.w + ux * s * S.h) * cap; P[o + 1] = cy[i] + (sy * c * S.w + uy * s * S.h) * cap; P[o + 2] = cz[i] + uz * s * S.h * cap
            let X = sx * c * S.h + ux * s * S.w, Y = sy * c * S.h + uy * s * S.w, Z = uz * s * S.w; if (i >= M - 2) { X += tx * S.w * 0.6; Y += ty * S.w * 0.6; Z += tz * S.w * 0.6 }
            const q = Math.hypot(X, Y, Z) || 1; Q[o] = X / q; Q[o + 1] = Y / q; Q[o + 2] = Z / q; o += 3
          }
        }
      }
    })
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.normal.needsUpdate = true
  }
}
const COS = Array.from({ length: SIDES }, (_, j) => Math.cos((j / SIDES) * Math.PI * 2)), SIN = Array.from({ length: SIDES }, (_, j) => Math.sin((j / SIDES) * Math.PI * 2))
export { WORD }

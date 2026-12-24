import * as THREE from 'three'
import type { Cut } from '../shop.ts'
import { mix, noise, seeded } from './kit.ts'

/** How each cut of noodle looks: half width, half height, how many fill a bowl, how wavy. */
export const CUTS: Record<Cut, { w: number; h: number; n: number; wave: number; freq: number }> = {
  'Thin and straight': { w: 0.026, h: 0.026, n: 92, wave: 0, freq: 0 },
  'Wavy': { w: 0.032, h: 0.027, n: 72, wave: 0.03, freq: 15 },
  'Wide and flat': { w: 0.066, h: 0.017, n: 46, wave: 0.012, freq: 5 },
  'Thick and round': { w: 0.043, h: 0.043, n: 50, wave: 0, freq: 0 },
}
export const NOODLE = '#ffc648'

/** Builds round or flat tubes along many paths into one mesh. */
export function tubes(paths: THREE.Vector3[][], w: number, h: number, sides = 7, tint = NOODLE) {
  const S = paths[0].length, V = paths.length * S * sides, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), color = new Float32Array(V * 3), rough = new Float32Array(V), idx: number[] = []
  const t = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), rnd = seeded(7)
  paths.forEach((p, k) => {
    const shade = mix(tint, '#ffe69a', rnd() * 0.6)
    up.set(0, 1, 0)
    for (let i = 0; i < S; i++) {
      t.copy(p[Math.min(S - 1, i + 1)]).sub(p[Math.max(0, i - 1)]).normalize()
      side.crossVectors(t, up); if (side.lengthSq() < 1e-5) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, t).normalize()
      const cap = i === 0 || i === S - 1 ? 0.45 : 1
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = (k * S + i) * sides + j
        pos.set([p[i].x + (side.x * c * w + up.x * s * h) * cap, p[i].y + (side.y * c * w + up.y * s * h) * cap, p[i].z + (side.z * c * w + up.z * s * h) * cap], o * 3)
        const nx = side.x * c * h + up.x * s * w, ny = side.y * c * h + up.y * s * w, nz = side.z * c * h + up.z * s * w, l = Math.hypot(nx, ny, nz) || 1
        nor.set([nx / l, ny / l, nz / l], o * 3); color.set([shade.r, shade.g, shade.b], o * 3); rough[o] = 0.3
        if (i < S - 1) { const b = (k * S + i) * sides, j2 = (j + 1) % sides; idx.push(b + j, b + sides + j, b + j2, b + j2, b + sides + j, b + sides + j2) }
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setAttribute('aRough', new THREE.BufferAttribute(rough, 1)); g.setIndex(idx)
  return g
}

const S = 44
/** Noodles folded into a bowl the way a cook would lay them. The broth is at y = 0. */
export function bowlPaths(cut: Cut) {
  const { n, w, h, wave, freq } = CUTS[cut], rnd = seeded(31), out: THREE.Vector3[][] = []
  for (let k = 0; k < n; k++) {
    const under = k < n * 0.42, u = under ? k / (n * 0.42) : (k - n * 0.42) / (n * 0.58), v = (u - 0.5) * 2, turn = under ? 1.15 + rnd() * 0.5 : -0.25 + (rnd() - 0.5) * 0.28, lift = under ? 0.035 : 0.14
    const ph = rnd() * 6, reach = 1.04 * Math.sqrt(Math.max(0.12, 1 - v * v * 0.8)) * (0.9 + rnd() * 0.14), pts: THREE.Vector3[] = [], jitter = rnd() * h * 2.6
    for (let i = 0; i < S; i++) {
      const t = (i / (S - 1)) * 2 - 1, x = t * reach, z = v * 0.86 + 0.17 * Math.sin(t * 1.9 + v * 1.7 + (under ? 2 : 0)) * (1 - v * v * 0.5) + (noise(x * 2 + 9, v * 2.5 + 4, k * 0.13) - 0.5) * 0.3 + (wave ? Math.sin(t * freq + ph * 0.25 + k * 0.4) * wave : 0)
      const r2 = x * x + z * z, y = lift * (1 - r2 * 0.75) + jitter + (noise(x * 3, z * 3, k * 0.35) - 0.5) * (0.1 + w) - 0.22 * Math.max(0, Math.abs(t) - 0.72) / 0.28 - Math.max(0, r2 - 0.72) * 0.3
      const c = Math.cos(turn), s = Math.sin(turn); let X = x * c - z * s, Z = x * s + z * c; const R = Math.hypot(X, Z), m = 1.05; if (R > m) { X *= m / R; Z *= m / R }
      pts.push(new THREE.Vector3(X, y, Z))
    }
    out.push(pts)
  }
  return out
}
/** The same strands pressed into the dry block that comes in the packet. */
export function brickPaths(cut: Cut) {
  const { n } = CUTS[cut], rnd = seeded(5), out: THREE.Vector3[][] = [], layers = 4, per = Math.ceil(n / layers)
  for (let k = 0; k < n; k++) {
    const layer = Math.floor(k / per), lane = ((k % per) + 0.5) / per - 0.5, ph = rnd() * 0.7 + layer * 1.6, pts: THREE.Vector3[] = []
    for (let i = 0; i < S; i++) {
      const t = (i / (S - 1)) * 2 - 1, x = t * 0.74, z = lane * 1.2 + Math.sin(t * 15 + ph) * 0.062
      pts.push(new THREE.Vector3(x, (layer - 1.5) * 0.085 + Math.sin(t * 15 + ph + 1.3) * 0.032, z))
    }
    out.push(pts)
  }
  return out
}
/** Loose noodles that can also be a dry block: `uBlock` 1 is dry, 0 is cooked. Strands let go one after another. */
export function cookGeometry(cut: Cut) {
  const { w, h } = CUTS[cut], a = tubes(bowlPaths(cut), w, h, 6), b = tubes(brickPaths(cut), w * 0.8, h * 0.8, 6, '#ffe08c'), V = a.attributes.position.count, delay = new Float32Array(V), sides = 6, n = CUTS[cut].n
  for (let i = 0; i < V; i++) { const k = Math.floor(i / (S * sides)); delay[i] = ((k * 37) % n) / n }
  a.setAttribute('aBlock', b.attributes.position); a.setAttribute('aBlockN', b.attributes.normal); a.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1))
  return a
}
export function loosen(m: THREE.Material, block: THREE.IUniform<number>) {
  const before = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uBlock = block
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBlock; attribute vec3 aBlockN; attribute float aDelay; uniform float uBlock;\nfloat blockMix(){ float t = clamp((uBlock * 1.6 - aDelay * .6), 0., 1.); return t * t * (3. - 2. * t); }')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, aBlockN, blockMix()) + vec3(0., 1e-4, 0.));')
      .replace('#include <begin_vertex>', 'vec3 transformed = mix(position, aBlock, blockMix());\nvRough = mix(aRough, .75, blockMix());')
  }
  m.customProgramCacheKey = () => 'loosen'
  return m
}

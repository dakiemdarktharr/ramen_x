import * as THREE from 'three'
import type { Pack } from '../shop.ts'
import { chopsticks, topping } from './food.ts'
import { bend, col, disc, join, painted, part, smooth, weld } from './kit.ts'
import { brothGeo, emptyBowl, gloss, once, paint, solid } from './look.ts'
import { cookGeometry, loosen } from './noodles.ts'

const lerp = THREE.MathUtils.lerp, clamp = (x: number) => THREE.MathUtils.clamp(x, 0, 1)
const drop = (t: number) => { const a = 2.75, b = 7.5625; if (t < 1 / a) return b * t * t; if (t < 2 / a) return b * (t -= 1.5 / a) * t + 0.75; if (t < 2.5 / a) return b * (t -= 2.25 / a) * t + 0.9375; return b * (t -= 2.625 / a) * t + 0.984375 }
const FLOOR = -0.6
const across = (y: number) => { const P: [number, number][] = [[-0.63, 0.25], [-0.54, 0.7], [-0.34, 0.98], [-0.08, 1.12], [0.02, 1.135]]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, b] = [P[i - 1], P[i]]; return lerp(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))) } return 1.135 }

function kettle() {
  const pts = [[0, 0], [0.62, 0], [0.74, 0.06], [0.78, 0.2], [0.74, 0.48], [0.58, 0.74], [0.34, 0.86], [0.32, 0.9]].map(([x, y]) => new THREE.Vector3(x, y, 0)), body = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(40).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), 64)
  const sp = new THREE.CatmullRomCurve3([[-0.6, 0.3], [-0.95, 0.42], [-1.08, 0.72], [-1.3, 0.9]].map(([x, y]) => new THREE.Vector3(x, y, 0))), spout = new THREE.TubeGeometry(sp, 24, 1, 18)
  { const a = spout.attributes.position, p = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i <= 24; i++) { sp.getPointAt(i / 24, c); const r = lerp(0.19, 0.075, i / 24); for (let j = 0; j <= 18; j++) { const k = i * 19 + j; p.fromBufferAttribute(a, k).sub(c).multiplyScalar(r).add(c); a.setXYZ(k, p.x, p.y, p.z) } } spout.computeVertexNormals() }
  const han = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.42, 0.72], [-0.46, 1.2], [0, 1.45], [0.46, 1.2], [0.42, 0.72]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, 0.055, 12)
  return join([part(weld(body), '#dd2410', 0.18), part(spout, '#dd2410', 0.18), part(han, p => (Math.abs(p.x) < 0.34 ? col('#32060c') : col('#fff4e4')), 0.3), part(new THREE.SphereGeometry(0.34, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), '#b91a09', 0.2, { at: [0, 0.88, 0], size: [1, 0.35, 1] }), part(new THREE.SphereGeometry(0.075, 20, 14), '#32060c', 0.3, { at: [0, 1.03, 0] })])
}
const SPOUT = new THREE.Vector3(-1.3, 0.9, 0)

/** One bowl of ramen being made. `show(t)`: 0 to 1 noodles drop, to 2 water, to 3 they loosen, to 4 paste and toppings. */
export class Cook {
  readonly group = new THREE.Group()
  private block = { value: 1 }
  private noodles: THREE.Mesh; private water: THREE.Mesh; private soup: THREE.Mesh; private stream: THREE.Mesh; private pot: THREE.Mesh; private sticks: THREE.Mesh; private tops: THREE.Mesh[] = []
  private soupMat = painted({ clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true }); private mat = loosen(painted(), this.block)
  t = -1
  constructor(public pack: Pack) {
    this.noodles = solid(once(`cook:${pack.cut}`, () => cookGeometry(pack.cut)), this.mat)
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = s => { s.uniforms.uBlock = this.block; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBlock; attribute float aDelay; uniform float uBlock;').replace('#include <begin_vertex>', 'float bm = clamp((uBlock * 1.6 - aDelay * .6), 0., 1.); bm = bm * bm * (3. - 2. * bm); vec3 transformed = mix(position, aBlock, bm);') }; this.noodles.customDepthMaterial = depth
    this.water = new THREE.Mesh(once('water', () => disc(20, 90)), new THREE.MeshPhysicalMaterial({ color: '#e9dfae', roughness: 0.06, transparent: true, opacity: 0.5, clearcoat: 1 })); this.water.renderOrder = 1
    this.soup = new THREE.Mesh(brothGeo(pack), this.soupMat); this.soup.receiveShadow = true; this.soup.renderOrder = 2
    this.stream = new THREE.Mesh(once('stream', () => { const g = new THREE.CylinderGeometry(0.07, 0.05, 1, 16, 24, true); g.translate(0, -0.5, 0); return bend(g, p => { const k = 1 + 0.16 * Math.sin(p.y * 40 + p.x * 20); p.x *= k; p.z *= k }) }), new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.05, transparent: true, opacity: 0.72, clearcoat: 1, side: THREE.DoubleSide })); this.stream.renderOrder = 3
    this.pot = solid(once('kettle', kettle), gloss); this.sticks = solid(once('sticks', chopsticks), gloss)
    const seen: Record<string, number> = {}
    for (const k of pack.toppings) { const i = seen[k] ?? 0; seen[k] = i + 1; const m = solid(once(`one:${k}:${i}`, () => topping(k, i)), paint); this.tops.push(m) }
    this.group.add(emptyBowl(), this.noodles, this.water, this.soup, this.stream, this.pot, this.sticks, ...this.tops)
    this.show(0, 0)
  }
  show(t: number, clock: number) {
    this.t = t
    const a = clamp(t), b = clamp(t - 1), c = clamp(t - 2), d = clamp(t - 3), filled = smooth(0.24, 0.9, b), level = lerp(FLOOR, 0, filled)
    this.block.value = 1 - c
    const n = this.noodles; n.visible = t > 0.001
    n.position.y = a < 1 ? lerp(2.9, -0.4, drop(a)) : lerp(-0.4, 0, Math.max(filled * 0.75, smooth(0, 0.9, c))); n.rotation.set((1 - a) * 0.7, 0.3 + (1 - a) * 0.8 - c * 0.3, (1 - a) * 0.3 + Math.sin(clock * 2) * 0.012 * filled * (1 - c))
    this.water.visible = b > 0.24 && d < 0.99; this.water.position.y = level; const r = across(level); this.water.scale.set(r, 1, r)
    const mix = smooth(0.02, 0.4, d); this.soup.visible = mix > 0; this.soupMat.opacity = mix; this.soupMat.depthWrite = mix > 0.98
    // the kettle comes in, tips, pours and leaves
    const on = b > 0.001 && b < 0.999, come = smooth(0, 0.18, b) * (1 - smooth(0.88, 1, b)), tip = smooth(0.12, 0.26, b) * (1 - smooth(0.82, 0.94, b)), p = this.pot
    p.visible = on; p.position.set(lerp(4.4, 1.62, come), lerp(2.2, 1.42, come), 0); p.rotation.z = tip * 0.62
    const s = SPOUT.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), p.rotation.z).add(p.position), run = smooth(0.23, 0.29, b) * (1 - smooth(0.84, 0.88, b)), end = smooth(0.8, 0.88, b)
    this.stream.visible = run > 0.01 || (end > 0 && end < 1); const len = s.y - level; this.stream.position.set(s.x, s.y - end * len, 0); this.stream.scale.set(1 + 0.08 * Math.sin(clock * 31), Math.max(0.01, len * (end > 0 ? 1 - end : smooth(0.2, 0.27, b))), 1); this.stream.rotation.y = clock * 9
    // chopsticks stir, then rest across the bowl
    const k = this.sticks, stir = smooth(0, 0.12, d) * (1 - smooth(0.36, 0.5, d)), rest = smooth(0.42, 0.62, d); k.visible = d > 0.001
    const ang = d * 34; k.position.set(lerp(lerp(3.6, 1.0 + Math.cos(ang) * 0.3, stir), 0.86, rest), lerp(lerp(2.6, 0.95, stir), 0.33, rest), lerp(Math.sin(ang) * 0.3, 0.92, rest)); k.rotation.set(0, lerp(0.2, 0.42, rest), lerp(0.95, 0.03, rest)); k.scale.setScalar(0.86)
    this.tops.forEach((m, i) => { const w = 0.4 / this.tops.length, q = clamp((d - 0.46 - i * w) / 0.24); m.visible = q > 0; m.position.y = lerp(1.9, 0, drop(q)); m.scale.setScalar(0.75 + 0.25 * smooth(0, 0.3, q)) })
  }
  dispose() { this.soupMat.dispose(); this.mat.dispose() }
}

import * as THREE from 'three'
import { pack as findPack, PACKS, type Pack } from '../shop.ts'
import { buildCarton, CARTON, slot } from './carton.ts'
import { Cook } from './cook.ts'
import { chopsticks } from './food.ts'
import { fullBowl, emptyBowl, gloss, once, paint, solid, studio } from './look.ts'
import { cookGeometry, loosen } from './noodles.ts'
import { PACK_H, packGeometry, packMaterials, printPack } from './pack.ts'
import { NoodleWord, WORD } from './word.ts'
import { painted, roll } from './kit.ts'

// One canvas for the whole shop. World units are CSS pixels of the page with y pointing up, so every
// model stands exactly on the HTML element that asked for it with a data-3d attribute.

const { lerp, clamp, smoothstep } = THREE.MathUtils
const out = (t: number) => 1 - (1 - t) ** 3, inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const PAD = 160
/** The block of noodles waits in the air above the bowl. */
export const HOVER = 0.24
const stepOf = (t: number) => (t > HOVER ? Math.ceil(t) : 0)
interface Box { x: number; y: number; w: number; h: number; bottom: number; top: number }
interface Actor { el: HTMLElement; obj: THREE.Group; kind: string; id: string; frame(dt: number, now: number, box: Box): boolean; gone?(): void; point?(x: number, y: number, vx: number, vy: number): void }
interface Pose { x: number; y: number; z: number; s: number; rx: number; ry: number; rz: number }
const spring = (v: { x: number; v: number }, to: number, dt: number, calm: boolean, k = 180, c = 18) => {
  if (calm) { v.x = to; v.v = 0; return false }
  const h = Math.min(dt, 0.033); v.v += ((to - v.x) * k - v.v * c) * h; v.x += v.v * h; return Math.abs(v.v) > 0.002 || Math.abs(to - v.x) > 0.0008 }

/** A drag belongs to the pointer that started it. Releasing outside the window can
 * leave us with no pointerup, only a blur or a move with the button already up. */
function drag(start: (e: PointerEvent) => boolean, move: (e: PointerEvent) => void, stop: () => void) {
  let owner: number | null = null
  const down = (e: PointerEvent) => { if (owner === null && e.button === 0 && start(e)) owner = e.pointerId }
  const end = () => { if (owner !== null) { owner = null; stop() } }
  const up = (e: PointerEvent) => { if (e.pointerId === owner) end() }
  const moving = (e: PointerEvent) => {
    if (e.pointerId !== owner) return
    if (e.buttons & 1) move(e)
    else end()
  }
  addEventListener('pointerdown', down); addEventListener('pointermove', moving)
  addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', end)
  return () => {
    removeEventListener('pointerdown', down); removeEventListener('pointermove', moving)
    removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('blur', end)
    end()
  }
}

export class Stage {
  private st; private W = 0; private H = 0; private raf = 0; private last = 0; private slow = 0; private ratio = 2
  /** 0 is full quality, 1 is one pixel per CSS pixel, 2 is fewer and a coarse shadow. It only goes up, so a slow computer does not swing between two sizes. */
  private level = 0
  /** What the last picture showed, and whether something in it has changed in a way that does not show in its place or size. */
  private drawn = ''; private stirred = true
  private actors = new Map<string, Actor>(); private flying: { obj: THREE.Object3D; from: Pose; to: () => Pose; t0: number; dur: number; done: () => void }[] = []
  private mats = new Map<string, THREE.Material[]>()
  private word: NoodleWord
  private until = 0; private mouse = { x: -1e5, y: -1e5, t: 0, moved: false }
  private heroIn = { t0: Infinity }
  cookTo = new Map<string, number>(); cookNow = new Map<string, number>()
  /** Hears when a bowl on the page reaches its next step. */
  onCook: ((key: string, step: number) => void) | null = null
  stepAt(key: string) { return stepOf(this.cookNow.get(key) ?? 0) }
  get calm() { return this.motion.matches }

  constructor(private canvas: HTMLCanvasElement, private motion: MediaQueryList) {
    this.st = studio(canvas); this.word = new NoodleWord(paint); this.resize()
    motion.addEventListener('change', () => {
      if (this.calm) {
        for (const f of this.flying) f.done()
        this.flying.length = 0
      }
      this.stirred = true; this.wake()
    })
    addEventListener('resize', () => { this.resize(); this.wake() }); addEventListener('scroll', () => this.wake(), { passive: true })
    for (const [on, what] of [[document, 'visibilitychange'], [canvas, 'webglcontextrestored']] as const) on.addEventListener(what, () => { this.stirred = true; this.wake() })
    addEventListener('focusin', () => this.wake()); addEventListener('focusout', () => this.wake())
    addEventListener('pointermove', e => { const n = performance.now(), m = this.mouse, dt = Math.max(8, n - m.t) / 1000, x = e.clientX, y = e.clientY + scrollY; for (const a of this.actors.values()) a.point?.(x, y, m.moved ? (x - m.x) / dt : 0, m.moved ? (y - m.y) / dt : 0); this.mouse = { x, y, t: n, moved: true }; this.wake() }, { passive: true })
    document.addEventListener('pointerleave', () => { this.mouse = { x: -1e5, y: -1e5, t: 0, moved: false }; this.wake() })
  }

  /** Prints the packets and uploads everything while the loading screen is up, a slice at a time. */
  async warm(photos: Map<string, CanvasImageSource>) {
    const rest = () => new Promise<void>(r => setTimeout(r, 0)), g = new THREE.Group(); g.position.set(0, 1e4, 0)
    for (const p of PACKS) { this.mats.set(p.id, packMaterials(p, printPack(p, photos.get(p.id) ?? null))); await rest(); g.add(fullBowl(p)); await rest(); once(`cook:${p.cut}`, () => cookGeometry(p.cut)); await rest(); const m = new THREE.Mesh(packGeometry(), this.mats.get(p.id)); g.add(m); for (const q of this.mats.get(p.id)!) { const t = (q as THREE.MeshPhysicalMaterial).map; if (t) this.st.gl.initTexture(t) } await rest() }
    const c = new Cook(PACKS[0]); c.show(3.5, 0); g.add(c.group, buildCarton().group, this.word.mesh.clone()); this.word.build(1); await rest()
    g.traverse(o => { o.frustumCulled = false }); this.st.scene.add(g); await this.st.gl.compileAsync(this.st.scene, this.st.cam); this.st.gl.render(this.st.scene, this.st.cam); this.st.scene.remove(g) // `c` is not disposed: that would throw away the programs that were just compiled
    g.traverse(o => { o.frustumCulled = true })
  }

  private resize() {
    const r = document.documentElement; this.W = r.clientWidth; this.H = innerHeight + PAD * 2
    this.ratio = Math.min(devicePixelRatio, this.level > 1 ? 0.6 : this.level ? 1 : this.W < 700 ? 1.75 : 2); this.st.gl.setPixelRatio(this.ratio); this.st.gl.setSize(this.W, this.H, false)
    this.canvas.style.width = `${this.W}px`; this.canvas.style.height = `${this.H}px`; this.st.frame(this.W, this.H); this.stirred = true
  }
  /** Drawing has been too slow for a while: draws fewer pixels from now on. */
  private ease() {
    this.level = this.ratio > 1 ? 1 : 2; this.slow = 0
    if (this.level > 1) { const { shadow } = this.st.key; shadow.mapSize.set(512, 512); shadow.map?.dispose(); shadow.map = null }
    this.resize()
  }
  private box(el: Element): Box { const r = el.getBoundingClientRect(), y = r.top + scrollY; return { x: r.left + r.width / 2 - this.W / 2, y: -(y + r.height / 2), w: r.width, h: r.height, top: -y, bottom: -(y + r.height) } }
  private world(x: number, y: number) { return { x: x - this.W / 2, y: -y } }

  /** Call after every page render: finds what the page is asking for and starts the moves. */
  sync() {
    if (document.documentElement.clientWidth !== this.W) this.resize()
    const want = new Map<string, HTMLElement>()
    for (const el of document.querySelectorAll<HTMLElement>('[data-3d]')) want.set(el.dataset.key ?? el.dataset['3d']!, el)
    for (const [k, a] of this.actors) { const el = want.get(k); if (!el || el.dataset['3d'] !== a.kind || (el.dataset.id ?? '') !== a.id && a.kind !== 'hero' && a.kind !== 'cook') { this.st.scene.remove(a.obj); a.gone?.(); this.actors.delete(k) } }
    for (const [k, el] of want) {
      const a = this.actors.get(k)
      if (a) { a.el = el; continue }
      const kind = el.dataset['3d']!, id = el.dataset.id ?? '', made = kind === 'hero' ? this.hero(el) : kind === 'pack' ? this.packet(el, id) : kind === 'bowl' ? this.dish(el, id) : kind === 'cook' ? this.cook(el, id) : kind === 'carton' ? this.carton(el) : kind === 'cut' ? this.brick(el, id) : this.ware(el, id)
      this.actors.set(k, made); this.st.scene.add(made.obj)
    }
    this.wake()
  }
  /** Starts the noodles once the loading screen or curtain is out of the way. */
  begin() { if (this.heroIn.t0 === Infinity) this.heroIn.t0 = performance.now(); this.wake() }
  hold() { this.heroIn.t0 = Infinity }

  private packMesh(id: string) { const m = new THREE.Mesh(packGeometry(), this.mats.get(id)!); m.castShadow = m.receiveShadow = true; return m }

  // ---- the noodles that spell the name ----
  private hero(el: HTMLElement): Actor {
    const stage = this, g = new THREE.Group(), w = this.word, dishes = new Map<string, THREE.Group>(), spot = new THREE.Group(); g.add(w.mesh, spot)
    let shown = el.dataset.id!, grow = 0, swap = -1, hop = { x: 0, v: 0 }, unit = 1, cx = 0, cy = 0, done = false, yaw = { x: 0, v: 0 }
    const dish = (id: string) => { let d = dishes.get(id); if (!d) dishes.set(id, (d = fullBowl(findPack(id)!))); return d }
    const serve = (id: string) => { spot.clear(); spot.add(dish(id)); w.setCut(findPack(id)!.cut); shown = id }
    serve(shown)
    const inWord = (x: number, y: number) => { const p = this.world(x, y); return [(p.x - cx) / unit, (p.y - cy) / unit] as const }
    const gone = drag(e => {
      if ((e.target as Element).closest('a,button,input')) return false
      const [x, y] = inWord(e.clientX, e.clientY + scrollY)
      if (e.pointerType === 'touch') {
        if (!stage.calm && w.near(x, y).d < 0.6) { w.brush(x, y, 6, 5); this.wake() }
        return false
      }
      if (!w.hold(x, y)) return false
      e.preventDefault(); document.documentElement.classList.add('pulling'); this.wake()
      return true
    }, e => w.drag(...inWord(e.clientX, e.clientY + scrollY)), () => {
      if (stage.calm) w.still(); else w.drop()
      document.documentElement.classList.remove('pulling'); this.wake()
    })
    w.still()
    return {
      el, obj: g, kind: 'hero', id: '',
      point: (x, y, vx, vy) => { const [a, b] = inWord(x, y); if (!w.held) { if (!stage.calm && Math.abs(vx) + Math.abs(vy) > 0 && a > -1 && a < 6 && b > -1.4 && b < 2.4) w.brush(a, b, vx / unit, -vy / unit); const near = w.near(a, b).d < 0.3; this.actors.get('hero')?.el.classList.toggle('near', near) } },
      gone,
      frame(this: Actor, dt, now, b) {
        const want = this.el.dataset.id!, tall = 4.55
        unit = Math.min(b.w / 5.7, b.h / tall); cx = b.x - ((WORD.left + WORD.right) / 2 - 0.02) * unit; cy = b.top - (b.h - tall * unit) / 2 - 1.86 * unit
        if (want !== shown && swap < 0) { swap = now }
        const t = (now - stage.heroIn.t0) / 1000
        if (stage.calm) {
          grow = 1; done = true; swap = -1; stage.heroIn.t0 = now - 1000
          if (want !== shown) serve(want)
          if (!w.held && w.energy) w.still()
        }
        else if (swap >= 0) { // slurp back into the bowl, change the bowl, shoot out again
          const q = (now - swap) / 1000; if (q < 0.24) grow = Math.min(grow, 1 - inOut(clamp(q / 0.24, 0, 1))); else { if (want !== shown) { serve(want); hop.v = 9; yaw.v = 7 } stage.heroIn.t0 = now + 90; swap = -1; done = false; grow = 0 }
        } else { grow = t < 0 || !Number.isFinite(t) ? 0 : out(clamp(t / 0.95, 0, 1)); if (grow >= 0.97 && !done) { done = true; w.kick(1.5) } }
        const a = spring(hop, 0, dt, stage.calm, 260, 14), c = spring(yaw, 0, dt, stage.calm, 90, 12); w.step(dt)
        w.build(grow); w.mesh.position.set(cx, cy, 10); w.mesh.scale.setScalar(unit)
        const s = unit * 1.28; spot.position.set(b.x, cy - 1.27 * unit + hop.x * 9, 0); spot.scale.set(s * (1 - hop.x * 0.04), s * (1 + hop.x * 0.06), s * (1 - hop.x * 0.04)); spot.rotation.set(0.5, yaw.x * 0.5, 0)
        return a || c || swap >= 0 || grow < 1 && Number.isFinite(t) || w.energy > 0.0015 || w.held
      },
    }
  }

  // ---- packets ----
  private packet(el: HTMLElement, id: string): Actor {
    const g = new THREE.Group(), m = this.packMesh(id); g.add(m)
    let cur: Pose | null = null, from: Pose | null = null, t0 = 0, last = el, hot = { x: 0, v: 0 }, tx = { x: 0, v: 0 }, ty = { x: 0, v: 0 }
    const stage = this
    return {
      el, obj: g, kind: 'pack', id,
      frame(this: Actor, dt, now, b) {
        const lean = Number(this.el.dataset.lean ?? -0.16), s = Math.min(b.w / 1.04, b.h / (PACK_H * 1.04)), to: Pose = { x: b.x, y: b.bottom + (b.h - s * PACK_H) / 2, z: 40, s, rx: 0.1, ry: lean, rz: 0 }
        if (this.el !== last) { last = this.el; if (cur && !stage.calm) { from = cur; t0 = now } }
        if (stage.calm) from = null
        let p = to, busy = false
        if (from) { const k = clamp((now - t0) / 560, 0, 1), q = inOut(k); p = { x: lerp(from.x, to.x, q), y: lerp(from.y, to.y, q) + Math.sin(k * Math.PI) * 46, z: 40 + Math.sin(k * Math.PI) * 220, s: lerp(from.s, to.s, q), rx: to.rx, ry: lerp(from.ry, to.ry - Math.PI * 2, q), rz: Math.sin(k * Math.PI) * 0.12 }; busy = k < 1; if (!busy) from = null }
        cur = { ...p, ry: to.ry }
        const over = this.el.closest('[data-over]') ?? this.el, inside = !stage.calm && over.matches(':hover'), r = over.getBoundingClientRect(), mx = clamp((stage.mouse.x - r.left - r.width / 2) / (r.width / 2), -1, 1), my = clamp((stage.mouse.y - scrollY - r.top - r.height / 2) / (r.height / 2), -1, 1)
        const a = spring(hot, inside ? 1 : 0, dt, stage.calm), c = spring(tx, inside ? mx : 0, dt, stage.calm, 120, 15), d = spring(ty, inside ? my : 0, dt, stage.calm, 120, 15), q = stage.calm ? 0 : 1
        g.position.set(p.x, p.y + hot.x * s * 0.05 * q, p.z + hot.x * 60 * q); g.scale.setScalar(p.s * (1 + hot.x * 0.035 * q)); g.rotation.set(p.rx + ty.x * 0.16 * q, p.ry + tx.x * 0.42 * q + hot.x * -lean * 0.6 * q, p.rz - tx.x * 0.05 * q)
        return busy || a || c || d
      },
    }
  }

  // ---- a finished bowl that can be turned ----
  private dish(el: HTMLElement, id: string): Actor {
    const stage = this, g = new THREE.Group(), spin = new THREE.Group(); spin.add(fullBowl(findPack(id)!)); g.add(spin)
    let yaw = 0, v = 0, grab = false, px = 0; const pop = { x: this.calm ? 1 : 0, v: 0 }, t0 = performance.now() + 160
    const release = drag(e => {
      if (!(e.target as Element).closest?.('[data-turn]')) return false
      grab = true; px = e.clientX; this.wake()
      return true
    }, e => {
      const turn = (e.clientX - px) * 0.0085
      yaw += turn; px = e.clientX
      if (this.calm) this.stirred = true
      else v = turn
      this.wake()
    }, () => { grab = false })
    const key = (e: KeyboardEvent) => {
      if (!(e.target as Element).matches?.('[data-turn]') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      const direction = e.key === 'ArrowLeft' ? -1 : 1
      if (this.calm) { yaw += direction * Math.PI / 2; this.stirred = true }
      else v = direction * 0.09
      e.preventDefault(); this.wake()
    }
    addEventListener('keydown', key)
    return {
      el, obj: g, kind: 'bowl', id,
      gone: () => { release(); removeEventListener('keydown', key) },
      frame(dt, now, b) {
        if (stage.calm) { pop.x = 1; pop.v = v = 0 }
        const a = !stage.calm && (now > t0 ? spring(pop, 1, dt, stage.calm, 150, 15) : true)
        if (!grab) { const r = roll(v, dt); yaw += r.by; v = r.v } else v *= 0.8
        const s = Math.min(b.w / 2.62, b.h / 2.25) * Math.max(0.001, pop.x); g.position.set(b.x, b.y - s * 0.02, 460); g.scale.setScalar(s); g.rotation.set(0.66, 0, 0); spin.rotation.y = yaw + (1 - pop.x) * 1.4
        return a || Math.abs(v) > 0.0004
      },
    }
  }

  // ---- making a bowl, step by step ----
  private cook(el: HTMLElement, id: string): Actor {
    const g = new THREE.Group(); let c = new Cook(findPack(id)!), now_ = this.cookNow.get(el.dataset.key!) ?? HOVER; g.add(c.group); const stage = this, SECS = [0.75, 2.6, 1.7, 2.5]
    return {
      el, obj: g, kind: 'cook', id,
      gone: () => { c.dispose() },
      frame(this: Actor, dt, now, b) {
        const key = this.el.dataset.key!, want = this.el.dataset.id!, to = stage.cookTo.get(key) ?? HOVER
        if (want !== c.pack.id) { g.remove(c.group); c.dispose(); c = new Cook(findPack(want)!); g.add(c.group) }
        const was = now_; now_ = stage.calm || to < now_ ? to : Math.min(to, now_ + dt / SECS[Math.min(3, Math.floor(now_ + 1e-6))])
        if (stepOf(now_) !== stepOf(stage.cookNow.get(key) ?? 0)) stage.onCook?.(key, stepOf(now_)); stage.cookNow.set(key, now_); c.show(now_, now / 1000); if (now_ !== was) stage.stirred = true
        const s = Math.min(b.w / 2.7, b.h / 3.3); g.position.set(b.x, b.bottom + s * 1.12, 60); g.scale.setScalar(s); g.rotation.set(0.56, 0, 0)
        return now_ !== to
      },
    }
  }

  // ---- the delivery box ----
  private carton(el: HTMLElement): Actor {
    const g = new THREE.Group(), c = buildCarton(), stage = this; g.add(c.group)
    let have: { id: string; m: THREE.Mesh; y: { x: number; v: number } }[] = [], shut = 0, first = true, t = 0; const lift = { x: 0, v: 0 }
    return {
      el, obj: g, kind: 'carton', id: '',
      frame(this: Actor, dt, _n, b) {
        const want = (this.el.dataset.items ?? '').split(',').filter(Boolean), closing = this.el.dataset.shut === '1', left = [...want], keep: typeof have = []
        for (const h of have) { const i = left.indexOf(h.id); if (i >= 0) { left.splice(i, 1); keep.push(h) } else c.group.remove(h.m) }
        left.forEach((id, i) => { const m = stage.packMesh(id); c.group.add(m); keep.push({ id, m, y: { x: stage.calm ? 0 : 2.2 + (first ? i * 0.35 : 0), v: 0 } }) })
        have = keep; first = false
        let busy = false
        have.forEach((h, i) => { const s = slot(i), k = spring(h.y, 0, dt, stage.calm, 120, 14); busy ||= k; const down = closing ? smoothstep(t, 0.2, 0.8) : 0; if (h.m.position.x === 0 && h.m.position.z === 0) h.m.position.set(s.x, 0, s.z); const a = stage.calm ? 1 : Math.min(1, dt * 12); h.m.position.x = lerp(h.m.position.x, s.x, a); h.m.position.z = lerp(h.m.position.z, s.z, a); busy ||= Math.abs(h.m.position.x - s.x) + Math.abs(h.m.position.z - s.z) > 0.004; h.m.position.y = 0.06 + Math.max(h.y.x, -0.02) + 0.36 * (1 - down); h.m.scale.set(1, 1 - down * 0.02, 1); h.m.rotation.x = -0.07 * (1 - down) })
        if (!closing) t = shut = 0 // the same box goes on to the next page, where it is open again
        else if (stage.calm) { t = 2.4; shut = 1 }
        else { t += dt; shut = clamp((t - 0.7) / 1.5, 0, 1); if (shut >= 1 && t - dt < 2.2) lift.v = 7; busy ||= t < 2.4 }
        const k = spring(lift, 0, dt, stage.calm, 170, 11); c.shut(shut); have.forEach(h => { h.m.visible = shut < 0.95 })
        const s = Math.min(b.w / (CARTON.w * 1.5), b.h / 3.9); g.position.set(b.x, b.bottom + s * 0.62 + lift.x * s * 0.6, 0); g.scale.set(s, s * (1 + lift.x * 0.12), s); g.rotation.set(0.44, -0.3 + lift.x * 0.1, 0)
        return busy || k
      },
    }
  }

  // ---- the four cuts of noodle, dry until pointed at ----
  private brick(el: HTMLElement, id: string): Actor {
    const p = PACKS.find(p => p.cut === id) as Pack, block = { value: 1 }, mat = loosen(painted(), block), m = solid(once(`cook:${p.cut}`, () => cookGeometry(p.cut)), mat), g = new THREE.Group(), h = { x: 1, v: 0 }, stage = this; g.add(m)
    return { el, obj: g, kind: 'cut', id, gone: () => mat.dispose(), frame(this: Actor, dt, _n, b) {
      const on = this.el.closest('[data-over]')!.matches(':hover,:focus-within') || this.el.dataset.on === '1', target = on ? 0 : 1
      if (stage.calm && h.x !== target) stage.stirred = true
      const moving = spring(h, target, dt, stage.calm, 34, 11)
      block.value = clamp(h.x, 0, 1); const s = Math.min(b.w / 2.5, b.h / 1.9); g.position.set(b.x, b.y, 40); g.scale.setScalar(s); g.rotation.set(0.72, -0.35 + (1 - h.x) * 0.5, 0); return moving
    } }
  }
  private ware(el: HTMLElement, id: string): Actor {
    const g = new THREE.Group(), m = id === 'bowl' ? emptyBowl() : solid(once('sticks', chopsticks), gloss), h = { x: 0, v: 0 }, stage = this; g.add(m)
    return { el, obj: g, kind: 'ware', id, frame(this: Actor, dt, _n, b) { const on = !stage.calm && (this.el.closest('[data-over]') ?? this.el).matches(':hover'), a = spring(h, on ? 1 : 0, dt, stage.calm, 110, 13), q = stage.calm ? 0 : h.x, s = id === 'bowl' ? Math.min(b.w / 2.75, b.h / 1.95) : Math.min(b.w / 2.7, b.h / 1.8); g.position.set(b.x, b.y + q * s * 0.06 + (id === 'bowl' ? s * 0.2 : 0), 60); g.scale.setScalar(s); if (id === 'bowl') g.rotation.set(0.42 + q * 0.3, q * 1.1, -0.05); else g.rotation.set(0.7, 0.35 - q * 0.3, 0.55 + q * 0.12); return a } }
  }

  /** Throws a packet from an element to the cart link. */
  toss(id: string, el: Element, target: Element, done: () => void) {
    if (this.calm || !findPack(id)) return done()
    const m = this.packMesh(id), a = this.box(el), s = Math.min(a.w / 1.04, a.h / (PACK_H * 1.04)) * 0.9, from: Pose = { x: a.x, y: a.bottom + (a.h - s * PACK_H) / 2, z: 320, s, rx: 0.1, ry: 0, rz: 0 }; this.st.scene.add(m)
    this.flying.push({ obj: m, from, to: () => { const b = this.box(target); return { x: b.x, y: b.y - 14, z: 320, s: 26, rx: 0.2, ry: Math.PI * 2, rz: -0.5 } }, t0: performance.now(), dur: 620, done: () => { this.st.scene.remove(m); done() } }); this.wake()
  }

  /** Keeps drawing while the page itself is moving. */
  follow(ms: number) { this.until = Math.max(this.until, performance.now() + ms); this.wake() }
  wake() { if (!this.raf && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.loop) } }
  private loop = (now: number) => {
    this.raf = 0; if (document.hidden) return
    const gap = this.last ? now - this.last : 16; this.last = now; const dt = Math.min(0.05, gap / 1000), top = scrollY - PAD, seen = [scrollY - 260, scrollY + innerHeight + 260]
    if (this.slow > 1 && this.level < 2) this.ease()
    let busy = false, see = `${top} ${this.W} ${this.H} ${this.ratio}`
    for (const [k, a] of this.actors) { const r = a.el.getBoundingClientRect(), y = r.top + scrollY, on = y + r.height > seen[0] && y < seen[1] && r.width > 0; a.obj.visible = on; if (!on) continue; const b = this.box(a.el), { id, items, shut } = a.el.dataset; see += ` ${k} ${b.x} ${b.y} ${b.w} ${b.h} ${id} ${items} ${shut}`; if (a.frame(dt, now, b)) busy = true }
    for (const f of [...this.flying]) { const k = clamp((now - f.t0) / f.dur, 0, 1), q = inOut(k), to = f.to(), m = f.obj; m.position.set(lerp(f.from.x, to.x, q), lerp(f.from.y, to.y, q) + Math.sin(k * Math.PI) * 90, lerp(f.from.z, to.z, q)); m.scale.setScalar(lerp(f.from.s, to.s, q)); m.rotation.set(lerp(f.from.rx, to.rx, q), lerp(f.from.ry, to.ry, q), to.rz * q); busy = true; if (k >= 1) { this.flying.splice(this.flying.indexOf(f), 1); f.done() } }
    if (busy || this.stirred || see !== this.drawn) { // a pointer that only passes by changes nothing, so nothing is drawn
      const { gl, cam, scene, light } = this.st, cy = -(top + this.H / 2); cam.position.y = cy; light(0, Math.round(cy / 40) * 40)
      this.canvas.style.transform = `translate3d(0,${top}px,0)`; gl.render(scene, cam)
    }
    this.drawn = see; this.stirred = busy // the frame in which something comes to rest is drawn too
    if (now < this.until) busy = true
    if (busy) { this.slow = gap > (this.ratio > 1 ? 34 : 50) ? this.slow + 0.04 : Math.max(0, this.slow - 0.01); this.raf = requestAnimationFrame(this.loop) }
  }
}

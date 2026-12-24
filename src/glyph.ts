// The word "hup" drawn as bundles of noodles. The logo, the packets and the 3D lettering all come from these six curves.
type P = [number, number]
const arc = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 14): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] })
const PI = Math.PI
/** `root` is where the bundle leaves the broth. Letters stand on y = 0, are 1 tall, and y points up. */
export const STROKES: { root?: P; line: P[] }[] = [
  { root: [1.45, -1.25], line: [[0, -0.02], [0, 0.6], [0, 1.2], [0, 1.72]] },
  { root: [1.85, -1.25], line: [[1.1, -0.02], [1.1, 0.25], ...arc(0.56, 0.45, 0.54, 0.55, 0, PI * 0.92)] },
  { line: [...arc(2.45, 0.55, 0.54, 0.55, 0, -PI), [1.91, 0.75], [1.91, 1.0]] },
  { root: [2.7, -1.25], line: [[2.99, -0.02], [2.99, 0.4], [2.99, 1.0]] },
  { root: [3.1, -1.25], line: [[3.8, -0.5], [3.8, 0.2], [3.8, 1.0]] },
  { line: arc(4.36, 0.5, 0.54, 0.51, -PI * 0.92, PI * 0.92, 24) },
]
export const WORD = { left: -0.2, right: 5.1, top: 1.8, bottom: -0.62, width: 5.3 }
/** Flat lines for the logo and packets: each stroke repeated side by side. */
export function logoLines(strands = 4, wide = 0.34): P[][] {
  const out: P[][] = []
  for (const s of STROKES) for (let k = 0; k < strands; k++) {
    const o = ((k + 0.5) / strands - 0.5) * wide
    out.push(s.line.map((p, i) => { const a = s.line[Math.max(0, i - 1)], b = s.line[Math.min(s.line.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - (dy / l) * o, p[1] + (dx / l) * o] }))
  }
  return out
}
/** For an SVG with viewBox "-0.25 -1.8 5.4 2.45". */
export const LOGO = logoLines().map(l => 'M' + l.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join('L')).join('')

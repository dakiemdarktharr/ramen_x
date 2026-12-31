import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roll } from './kit.ts'

test('a pushed bowl turns equally far at every frame rate', () => {
  const turn = (fps: number) => { let v = 0.09, all = 0; for (let i = 0; i < fps * 5; i++) { const r = roll(v, 1 / fps); all += r.by; v = r.v } return all }
  for (const fps of [20, 60, 144]) assert.ok(Math.abs(turn(fps) - turn(60)) < 1e-6, `${fps} frames a second: ${turn(fps)}`)
})

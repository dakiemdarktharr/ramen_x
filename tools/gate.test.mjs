import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choose, entryBytes, run, summarise } from './gate.mjs'
import { newest } from './shot.mjs'
const NAMES = ['mouse', 'keyboard and history', 'keyboard checkout'], good = async ok => { ok(true, 'one'); ok(1, 'two') }
const go = async (scenarios, o = {}) => { const lines = [], records = await run(scenarios, o.chosen ?? Object.keys(scenarios), { log: (...a) => lines.push(a.join(' ')), ...o }); return { ...summarise(records, Object.keys(scenarios).length), log: lines.join('\n') } }

test('initial download counts source and built entries and refuses missing measurements', async () => {
  const base = 'http://localhost:5195/'
  const file = (url, size) => ({ url: () => url, ok: () => true, body: async () => Buffer.alloc(size) })
  for (const path of ['/src/main.tsx', './assets/index.js']) {
    const url = new URL(path, base).href, css = base + 'assets/style.css'
    assert.equal(await entryBytes(new Set([url, css]), [file(url, 500 * 1024), file(css, 64), file(base + 'stage.js', 42)]), 500 * 1024 + 64)
    await assert.rejects(entryBytes(new Set([url, css]), [file(css, 64)]), /did not load/)
    await assert.rejects(entryBytes(new Set([url]), [file(url, 0)]), /No entry code/)
  }
  await assert.rejects(entryBytes(new Set(), []), /No entry code/)
})

test('choosing: nothing means all, and part of a name finds every match once, in order', () => {
  assert.deepEqual(choose(NAMES, []), { chosen: NAMES, error: '' }); assert.deepEqual(choose(NAMES, ['keyboard']).chosen, NAMES.slice(1)); assert.deepEqual(choose(NAMES, ['checkout', 'mouse', 'keyboard']).chosen, NAMES)
})
test('choosing: a typo, a mix, an empty name and an empty list are all errors', () => {
  for (const s of [['mose'], ['mouse', 'mose'], ['mose', 'mouse'], [''], [' '], ['mouse', '']]) { const r = choose(NAMES, s); assert.deepEqual(r.chosen, [], s.join()); for (const n of NAMES) assert.ok(r.error.includes(n)) }
  assert.match(choose([], []).error, /no scenarios/)
})
test('a good run passes with exact counts', async () => {
  const r = await go({ a: good, b: good, c: good }); assert.equal(r.pass, true); assert.equal(r.code, 0)
  assert.equal(r.text, 'Scenarios: 3 of 3 selected, 3 started, 3 completed, 0 failed\nChecks: 6 made, 6 passed, 0 failed\nPASSED: 6 checks in 3 scenarios')
})
test('choosing some runs only those and says so', async () => { const r = await go({ a: good, b: async () => { throw new Error('must not run') } }, { chosen: ['a'] }); assert.equal(r.code, 0); assert.match(r.text, /1 of 2 selected, 1 started, 1 completed, 0 failed\n.*\nPASSED: 2 checks in 1 scenario$/) })
test('a failed check fails the run and is named', async () => {
  const r = await go({ a: good, b: async ok => { ok(true, 'fine'); ok(false, 'price is right', '$9') } }); assert.equal(r.code, 1); assert.deepEqual([r.completed, r.failed, r.passedChecks, r.failedChecks], [2, 1, 3, 1]); assert.match(r.log, /FAILED b: price is right \$9/); assert.match(r.text, /NOT PASSED:\n {2}b: 1 of 2 checks failed/)
})
test('an error before the first check fails the run', async () => { const r = await go({ a: async () => { throw new Error('no page') } }); assert.equal(r.code, 1); assert.deepEqual([r.started, r.completed, r.failed, r.passedChecks, r.failedChecks], [1, 0, 1, 0, 0]); assert.match(r.text, /a: stopped, no page/) })
test('an error is not taken off the number of passed checks', async () => { const r = await go({ a: good, b: async ok => { ok(true, 'one'); throw new Error('lost') } }); assert.equal(r.code, 1); assert.deepEqual([r.completed, r.failed, r.passedChecks, r.failedChecks], [1, 1, 3, 0]) })
test('a scenario that is missing or throws at once is a failure, not a crash', async () => { const r = await go({ a: () => { throw 'odd' }, b: good }, { chosen: ['a', 'b', 'gone'] }); assert.equal(r.code, 1); assert.deepEqual([r.started, r.completed, r.failed], [3, 1, 2]) })
test('checking nothing is not passing, alone or beside a good scenario', async () => {
  assert.equal((await go({ a: async () => {} })).code, 1); const r = await go({ a: async () => {}, b: good }); assert.equal(r.code, 1); assert.match(r.text, /a: finished without checking anything/); assert.equal(summarise([]).code, 1)
})
test('a scenario that never ends fails the run', async () => { const r = await go({ a: ok => { ok(true, 'one'); return new Promise(() => {}) }, b: good }, { timeout: 30 }); assert.equal(r.code, 1); assert.equal(r.completed, 1); assert.match(r.text, /a: stopped, not finished after 0.03 s/) })
test('a scenario that was never started fails the run', () => { const r = summarise([{ name: 'a', started: false, completed: false, error: '', passed: 0, failed: 0 }]); assert.equal(r.code, 1); assert.match(r.text, /a: never started/) })
test('a check that was not awaited is a failure', async () => { const r = await go({ a: async ok => { ok(Promise.resolve(false), 'forgot') } }); assert.equal(r.failedChecks, 1); assert.equal(r.code, 1); assert.match(r.log, /not awaited/) })
test('no more scenarios run at once than there are lanes', async () => { let now = 0, most = 0; const s = async ok => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 5)); now--; ok(true, 'x') }; for (const lanes of [1, 2]) { most = 0; assert.equal((await go({ a: s, b: s, c: s, d: s }, { lanes })).completed, 4); assert.equal(most, lanes) } })
test('what surrounds a scenario is closed before the next one starts, also when the scenario never ends or breaks', async () => {
  const seen = [], within = async go => { seen.push('open'); try { return await go() } finally { seen.push('close') } }, r = await go({ a: () => new Promise(() => {}), b: async () => { throw new Error('gone') }, c: good }, { timeout: 30, lanes: 1, within })
  assert.deepEqual(seen, ['open', 'close', 'open', 'close', 'open', 'close']); assert.deepEqual([r.completed, r.failed, r.code], [1, 2, 1])
})
test('a scenario whose surroundings cannot be opened fails, and the next one still runs', async () => { let n = 0; const r = await go({ a: good, b: good }, { lanes: 1, within: go => { if (!n++) throw new Error('no browser'); return go() } }); assert.equal(r.code, 1); assert.deepEqual([r.completed, r.failed], [1, 1]); assert.match(r.text, /a: stopped, no browser/) })
test('checks that a given-up scenario still makes are not counted', async () => { const late = ok => new Promise(r => setTimeout(() => { ok(false, 'too late'); r() }, 40)), r = await go({ a: late, b: async ok => { await new Promise(r => setTimeout(r, 90)); ok(true, 'fine') } }, { timeout: 20, lanes: 1 }); assert.equal(r.failedChecks, 0); assert.doesNotMatch(r.log, /too late/) })
test('the newest Chromium is found by number, not by spelling', () => assert.equal(newest(['chromium-999', 'chromium-1228', 'chromium_headless_shell-2000', 'ffmpeg-1011']), 'chromium-1228'))

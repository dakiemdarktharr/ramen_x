// The pass and fail rules of the browser walk, kept away from the browser so they can be tested without one.
/** Count every named script and stylesheet once. Missing responses are not zero-byte downloads. */
export async function entryBytes(named, responses) {
  const files = new Map(responses.map(r => [r.url(), r]))
  let total = 0
  for (const url of named) {
    const file = files.get(url)
    if (!file?.ok()) throw new Error('An entry file did not load')
    total += (await file.body()).length
  }
  if (!total) throw new Error('No entry code was measured')
  return total
}

export const EXIT = { pass: 0, failed: 1, selection: 2 }

/** Picks scenarios. A selector finds every scenario whose name contains it, and each selector has to find something. */
export function choose(names, selectors) {
  const unknown = selectors.filter(s => !s.trim() || !names.some(n => n.includes(s)))
  if (unknown.length) return { chosen: [], error: `No scenario matches ${unknown.map(s => JSON.stringify(s)).join(', ')}. Nothing was run.\nAvailable scenarios:\n${names.map(n => `  ${n}`).join('\n')}` }
  const chosen = names.filter(n => !selectors.length || selectors.some(s => n.includes(s)))
  return chosen.length ? { chosen, error: '' } : { chosen, error: 'There are no scenarios to run.' }
}

/** Runs the chosen scenarios, a few at a time. Each gets its own `ok(value, name, extra)`, so every check is counted for the scenario that made it.
    `within` surrounds each of them, also one that is given up, so what a scenario opened is closed before the next one starts. */
export async function run(scenarios, chosen, { lanes = 3, timeout = 240_000, log = console.log, within = go => go() } = {}) {
  const records = chosen.map(name => ({ name, started: false, completed: false, error: '', passed: 0, failed: 0 })), queue = [...records]
  const one = async r => {
    r.started = true; let over = false
    const ok = (value, name, extra = '') => {
      if (over) return // given up: what it still does while it is being closed is not a result
      const waits = typeof value?.then === 'function' // a promise is always truthy, so a forgotten await would pass whatever happened
      if (value && !waits) { r.passed++; return }
      r.failed++; log('  FAILED', `${r.name}: ${name}`, waits ? 'the check was not awaited' : extra)
    }
    let timer
    try {
      await within(() => Promise.race([scenarios[r.name](ok), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`not finished after ${timeout / 1000} s`)), timeout) })]).finally(() => { over = true }))
      r.completed = true
    } catch (e) { r.error = String(e?.message ?? e).slice(0, 300) || 'stopped without a message'; log('  STOPPED', `${r.name}: ${r.error}`) } finally { clearTimeout(timer) }
    log(r.completed ? 'done' : 'stopped', `${r.name}: ${r.passed} passed, ${r.failed} failed`)
  }
  const lane = async () => { while (queue.length) await one(queue.shift()) }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(lanes, records.length)) }, lane))
  return records
}

/** Scenarios and checks are counted apart. It passes only if every chosen scenario reached its end, made a check, and no check failed. */
export function summarise(records, available = records.length) {
  const n = f => records.filter(f).length, sum = k => records.reduce((a, r) => a + r[k], 0), checks = r => r.passed + r.failed
  const bad = r => !r.completed || r.failed > 0 || !checks(r)
  const t = { available, selected: records.length, started: n(r => r.started), completed: n(r => r.completed), failed: n(bad), passedChecks: sum('passed'), failedChecks: sum('failed') }
  const why = records.filter(bad).map(r => `  ${r.name}: ${!r.started ? 'never started' : r.error ? `stopped, ${r.error.split('\n')[0]}` : !r.completed ? 'did not finish' : r.failed ? `${r.failed} of ${checks(r)} checks failed` : 'finished without checking anything'}`)
  if (!t.selected) why.push('  no scenario was selected')
  const pass = !why.length && t.passedChecks > 0
  return { ...t, pass, code: pass ? EXIT.pass : EXIT.failed, text: [
    `Scenarios: ${t.selected} of ${t.available} selected, ${t.started} started, ${t.completed} completed, ${t.failed} failed`,
    `Checks: ${t.passedChecks + t.failedChecks} made, ${t.passedChecks} passed, ${t.failedChecks} failed`,
    pass ? `PASSED: ${t.passedChecks} checks in ${t.completed} ${t.completed === 1 ? 'scenario' : 'scenarios'}` : `NOT PASSED:\n${why.join('\n')}`,
  ].join('\n') }
}

// Spuštění: npx tsx --test lib/usage-monitor.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sumVercelUsage, fetchVercel, evaluateAll } from './usage-monitor'

test('sumVercelUsage sečte GB-h a invokace přes dny, chybějící pole = 0', () => {
  const [mem, inv] = sumVercelUsage([
    { function_execution_successful_gb_hours: 1.5, function_execution_error_gb_hours: 0.25,
      function_invocation_successful_count: 100, function_invocation_error_count: 2, function_invocation_throttle_count: 1 },
    { function_execution_successful_gb_hours: 2, function_execution_timeout_gb_hours: 0.25,
      function_invocation_successful_count: 50, function_invocation_timeout_count: 3 },
  ])
  assert.equal(mem.metric, 'fluid_memory_gbh')
  assert.equal(mem.value, 4)
  assert.equal(inv.metric, 'invocations_30d')
  assert.equal(inv.value, 156)
  assert.ok(mem.ok && inv.ok)
})

test('fetchVercel bez tokenu vrátí obě metriky jako selhané (necrashne)', async () => {
  const res = await fetchVercel({} as NodeJS.ProcessEnv)
  assert.equal(res.length, 2)
  assert.ok(res.every((m) => !m.ok && m.note?.includes('VERCEL_USAGE_TOKEN')))
})

test('Vercel metrika se vyhodnotí proti ručnímu limitu (76 % → ok, 85 % → warn)', () => {
  const thr = [{ service: 'vercel', metric: 'fluid_memory_gbh', label: 'x', unit: 'GB-h',
    manual_limit: 360, warn_ratio: 0.8, crit_ratio: 0.95, enabled: true }]
  const ev = (v: number) => evaluateAll(
    [{ service: 'vercel', metric: 'fluid_memory_gbh', value: v, unit: 'GB-h', limitValue: null, ok: true }], thr)[0].level
  assert.equal(ev(274), 'ok')
  assert.equal(ev(306), 'warn')
})

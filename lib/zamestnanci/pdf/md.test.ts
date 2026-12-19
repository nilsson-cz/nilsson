import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mdNaOdstavce } from './md'

test('markdown na odstavce', () => {
  assert.deepEqual(mdNaOdstavce('## Nadpis\n\nText **tučně** a *kurzíva*.\n\n- a\n- b'), ['Nadpis', 'Text tučně a kurzíva.', '• a\n• b'])
  assert.deepEqual(mdNaOdstavce(null), [])
})

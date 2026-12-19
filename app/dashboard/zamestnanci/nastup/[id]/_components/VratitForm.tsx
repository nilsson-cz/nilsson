'use client'

import { useState, useTransition } from 'react'
import { vratitNastup } from '@/app/actions/zamestnanci'

export default function VratitForm({ id }: { id: string }) {
  const [duvod, setDuvod] = useState('')
  const [zprava, setZprava] = useState<{ ok: boolean; text: string } | null>(null)
  const [pracuje, start] = useTransition()

  function vratit() {
    if (!duvod.trim()) return setZprava({ ok: false, text: 'Napište, co má zaměstnanec opravit.' })
    start(async () => {
      const r = await vratitNastup(id, duvod)
      setZprava(r.ok ? { ok: true, text: r.info ?? 'Vráceno.' } : { ok: false, text: r.chyba })
    })
  }

  return (
    <div className="space-y-2 text-sm">
      <p className="text-gray-600 dark:text-gray-400">Zaměstnanec uvidí důvod po přihlášení na stránce nástupu a dotazník opraví.</p>
      <textarea value={duvod} onChange={(e) => setDuvod(e.target.value)} rows={2} maxLength={1000}
        placeholder="Co je potřeba opravit nebo doplnit"
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm" />
      <div className="flex items-center gap-3">
        <button type="button" onClick={vratit} disabled={pracuje}
          className="rounded-lg border border-orange-300 px-3 py-1.5 text-sm text-orange-800 hover:bg-orange-50 disabled:opacity-50">
          Vrátit k opravě
        </button>
        {zprava && <span className={`text-sm ${zprava.ok ? 'text-emerald-700' : 'text-red-700'}`}>{zprava.text}</span>}
      </div>
    </div>
  )
}

'use client'

import { useState, useTransition } from 'react'
import { ulozitPodpisFormulare } from '@/app/actions/zamestnanci'

export default function PodpisForm({ id, datum }: { id: string; datum: string | null }) {
  const [hodnota, setHodnota] = useState(datum ?? '')
  const [zprava, setZprava] = useState<{ ok: boolean; text: string } | null>(null)
  const [pracuje, start] = useTransition()

  function ulozit() {
    start(async () => {
      const r = await ulozitPodpisFormulare(id, hodnota || null)
      setZprava(r.ok ? { ok: true, text: r.info ?? 'Uloženo.' } : { ok: false, text: r.chyba })
    })
  }

  return (
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="block">
        <span className="block text-xs text-gray-600 mb-1">Formulář podepsán dne</span>
        <input type="date" value={hodnota} onChange={(e) => setHodnota(e.target.value)}
          className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-1.5 text-sm" />
      </label>
      <button type="button" onClick={ulozit} disabled={pracuje}
        className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
        Uložit
      </button>
      {zprava && <span className={`text-xs ${zprava.ok ? 'text-emerald-700' : 'text-red-700'}`}>{zprava.text}</span>}
    </div>
  )
}

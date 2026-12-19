'use client'

import { useState, useTransition } from 'react'
import { poslatPozvankuZnovu, zrusitNastup } from '@/app/actions/zamestnanci'

export default function NastupAkce({ id, lzePoslatZnovu }: { id: string; lzePoslatZnovu: boolean }) {
  const [pending, start] = useTransition()
  const [zprava, setZprava] = useState<{ ok: boolean; text: string } | null>(null)

  function znovu() {
    start(async () => {
      const r = await poslatPozvankuZnovu(id)
      setZprava(r.ok ? { ok: true, text: r.info ?? 'Odesláno.' } : { ok: false, text: r.chyba })
    })
  }

  function zrusit() {
    const duvod = window.prompt('Zrušit nástup? Můžete uvést důvod (nepovinné):')
    if (duvod === null) return
    start(async () => {
      const r = await zrusitNastup(id, duvod)
      setZprava(r.ok ? { ok: true, text: 'Zrušeno.' } : { ok: false, text: r.chyba })
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        {lzePoslatZnovu && (
          <button type="button" onClick={znovu} disabled={pending}
            className="rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
            Poslat znovu
          </button>
        )}
        <button type="button" onClick={zrusit} disabled={pending}
          className="rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1 text-xs text-red-700 hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-50">
          Zrušit
        </button>
      </div>
      {zprava && <span className={`text-xs ${zprava.ok ? 'text-emerald-700' : 'text-red-700'}`}>{zprava.text}</span>}
    </div>
  )
}

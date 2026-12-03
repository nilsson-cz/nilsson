'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { potvrditZavazek } from '../actions'
import { useAkce } from '../useAkce'

export function ZavazekForm({ cil }: { cil: string }) {
  const router = useRouter()
  const [souhlas, setSouhlas] = useState(false)
  const { chyba, pracuji, spustit } = useAkce()

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-2 text-sm text-gray-800 dark:text-stone-200">
        <input type="checkbox" className="mt-1" checked={souhlas} onChange={(e) => setSouhlas(e.target.checked)} />
        Přečetl(a) jsem si závazek a budu se jím řídit.
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!souhlas || pracuji}
          onClick={() => spustit(() => potvrditZavazek(), () => router.replace(cil))}
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Ukládám…' : 'Potvrdit a pokračovat'}
        </button>
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

'use client'

import { useState } from 'react'
import { stahnoutZpravu, zverejnitZpravu } from '../actions'
import { useAkce } from '../useAkce'

export function ZpravaForm({ mesic, vychoziKomentar, zverejneno }: {
  mesic: string
  vychoziKomentar: string
  zverejneno: string | null
}) {
  const [komentar, setKomentar] = useState(vychoziKomentar)
  const { chyba, pracuji, spustit } = useAkce()

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
      <label className="block space-y-1 text-sm text-gray-700 dark:text-stone-300">
        <span>Komentář — jak se podněty řeší, co se změnilo (veřejné, bez podrobností o jednotlivých podnětech)</span>
        <textarea
          rows={4}
          maxLength={1500}
          value={komentar}
          onChange={(e) => setKomentar(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-800"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pracuji}
          onClick={() => spustit(() => zverejnitZpravu(mesic, komentar))}
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Ukládám…' : zverejneno ? 'Zveřejnit znovu (aktuální čísla)' : 'Zveřejnit'}
        </button>
        <a
          href={`/dashboard/duvera/zprava/pdf?mesic=${mesic}`}
          target="_blank"
          rel="noopener"
          className="text-sm text-violet-700 hover:underline dark:text-violet-400"
        >
          PDF k vyvěšení
        </a>
        {zverejneno && (
          <button
            type="button"
            disabled={pracuji}
            onClick={() => {
              if (confirm('Stáhnout zprávu z webu?')) spustit(() => stahnoutZpravu(mesic))
            }}
            className="text-sm text-gray-500 hover:underline"
          >
            Stáhnout z webu
          </button>
        )}
        {zverejneno && (
          <span className="text-xs text-gray-500">
            Zveřejněno {new Date(zverejneno).toLocaleString('cs-CZ', { timeZone: 'Europe/Prague', dateStyle: 'short', timeStyle: 'short' })}
          </span>
        )}
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </section>
  )
}

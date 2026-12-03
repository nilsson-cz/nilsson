'use client'

import { useState } from 'react'
import { zapsatKontrolu } from './actions'
import { useAkce } from './useAkce'

const vstup = 'rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800'

/** Záznam o vybrání fyzické schránky (kdy, kdo s kým, kolik lístků). Metodika: vybírá dvojice. */
export function KontrolaForm({ dnes }: { dnes: string }) {
  const [datum, setDatum] = useState(dnes)
  const [pocet, setPocet] = useState('0')
  const [pozn, setPozn] = useState('')
  const [druha, setDruha] = useState('')
  const [hotovo, setHotovo] = useState(false)
  const { chyba, pracuji, spustit } = useAkce()

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Vybráno dne
        <input type="date" className={vstup} value={datum} max={dnes} onChange={(e) => setDatum(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Počet lístků
        <input type="number" min={0} max={500} className={`${vstup} w-24`} value={pocet} onChange={(e) => setPocet(e.target.value)} />
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-gray-500">
        Vybíral(a) se mnou
        <input
          type="text"
          maxLength={80}
          className={vstup}
          value={druha}
          placeholder="např. zástupce školního parlamentu"
          onChange={(e) => setDruha(e.target.value)}
        />
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-gray-500">
        Poznámka (bez obsahu lístků)
        <input type="text" maxLength={500} className={vstup} value={pozn} onChange={(e) => setPozn(e.target.value)} />
      </label>
      <button
        type="button"
        disabled={pracuji}
        onClick={() =>
          spustit(() => zapsatKontrolu(datum, Number(pocet), pozn, druha), () => {
            setPozn('')
            setPocet('0')
            setHotovo(true)
          })
        }
        className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pracuji ? 'Ukládám…' : 'Zapsat kontrolu'}
      </button>
      {hotovo && !chyba && <span className="text-sm text-emerald-700">Uloženo.</span>}
      {chyba && <span className="text-sm text-red-600">{chyba}</span>}
    </div>
  )
}

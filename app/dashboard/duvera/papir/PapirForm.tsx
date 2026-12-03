'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { zapsatPapir, type PapirovyPodnet } from '../actions'
import { useAkce } from '../useAkce'
import { TEMATA } from '@/lib/duvera/temata'

type Clovek = { id: string; jmeno: string; popisek: string | null }
type Tema = PapirovyPodnet['tema']

const vstup = 'rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800'
const popis = 'flex flex-col gap-1 text-xs text-gray-500'

export function PapirForm({ dnes, lide, tridy, maxVyloucenych }: {
  dnes: string
  lide: Clovek[]
  tridy: string[]
  maxVyloucenych: number
}) {
  const router = useRouter()
  const [prijato, setPrijato] = useState(dnes)
  const [typ, setTyp] = useState<PapirovyPodnet['typ']>('neuvedeno')
  const [trida, setTrida] = useState('')
  const [tema, setTema] = useState<Tema>('')
  const [text, setText] = useState('')
  const [dalsi, setDalsi] = useState('')
  const [vylouceni, setVylouceni] = useState<string[]>([])
  const { chyba, pracuji, spustit } = useAkce()

  function prepnoutVylouceni(id: string) {
    setVylouceni((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  }

  function odeslat() {
    spustit(async () => {
      const r = await zapsatPapir({ prijato, typ, trida, tema, text, dalsi: dalsi || null, vylouceni })
      if (r.ok) router.push(`/dashboard/duvera/${r.id}`)
      return r.ok ? { ok: true } : r
    })
  }

  const prilisVyloucenych = vylouceni.length > maxVyloucenych

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <label className={popis}>
          Vybráno ze schránky
          <input type="date" className={vstup} value={prijato} max={dnes} onChange={(e) => setPrijato(e.target.value)} />
        </label>
        <label className={popis}>
          Pisatel
          <select className={vstup} value={typ} onChange={(e) => setTyp(e.target.value as PapirovyPodnet['typ'])}>
            <option value="neuvedeno">neuvedeno</option>
            <option value="zak">žák</option>
            <option value="rodic">rodič</option>
          </select>
        </label>
        <label className={popis}>
          Třída (jen pokud je na lístku)
          <select className={vstup} value={trida} onChange={(e) => setTrida(e.target.value)}>
            <option value="">—</option>
            {tridy.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className={popis}>
          Téma
          <select className={vstup} value={tema} onChange={(e) => setTema(e.target.value as Tema)}>
            <option value="">—</option>
            {TEMATA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <label className={popis}>
        Přepis lístku (nepovinné, ukládá se šifrovaně)
        <textarea
          rows={6}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
        />
      </label>

      <label className={popis}>
        Druhý čtenář (doporučeno)
        <select className={vstup} value={dalsi} onChange={(e) => setDalsi(e.target.value)}>
          <option value="">— bez druhého čtenáře —</option>
          {lide.filter((c) => !vylouceni.includes(c.id)).map((c) => (
            <option key={c.id} value={c.id}>{c.jmeno}{c.popisek ? ` (${c.popisek})` : ''}</option>
          ))}
        </select>
      </label>

      <details className="rounded-lg border border-gray-200 p-3 dark:border-stone-700">
        <summary className="cursor-pointer text-sm text-gray-600 dark:text-stone-300">
          Lístek uvádí, kdo ho číst nesmí ({vylouceni.length}/{maxVyloucenych})
        </summary>
        <div className="mt-2 grid max-h-64 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
          {lide.filter((c) => c.id !== dalsi).map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-stone-300">
              <input type="checkbox" checked={vylouceni.includes(c.id)} onChange={() => prepnoutVylouceni(c.id)} />
              {c.jmeno}
            </label>
          ))}
        </div>
      </details>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pracuji || prilisVyloucenych}
          onClick={odeslat}
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Ukládám…' : 'Zapsat podnět'}
        </button>
        {prilisVyloucenych && <span className="text-sm text-red-600">Vyloučit jde nejvýš {maxVyloucenych} osoby.</span>}
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

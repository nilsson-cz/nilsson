'use client'

import { useState } from 'react'
import { ulozitNastaveni, type NastaveniVstup } from '../actions'
import { useAkce } from '../useAkce'

type Clovek = { id: string; jmeno: string; popisek: string | null }

const vstup = 'rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800'
const popis = 'flex flex-col gap-1 text-xs text-gray-500'

export function NastaveniForm({ lide, vychozi, aktualniUzky, aktualniNahradnici }: {
  lide: Clovek[]
  vychozi: NastaveniVstup
  /** Skutečně použitý užší seznam (nastavení nebo výchozí odvození). */
  aktualniUzky: string[]
  aktualniNahradnici: string[]
}) {
  // Prázdné nastavení = výchozí odvození; ve formuláři předvyplníme to, co se reálně použije.
  const [uzky, setUzky] = useState<string[]>(vychozi.uzkySeznam.length ? vychozi.uzkySeznam : aktualniUzky)
  const [nahr, setNahr] = useState<string[]>(() => {
    const z = vychozi.nahradnici.length ? vychozi.nahradnici : aktualniNahradnici
    return [z[0] ?? '', z[1] ?? '', z[2] ?? '']
  })
  const [lhutaP, setLhutaP] = useState(String(vychozi.lhutaPripominka))
  const [lhutaE, setLhutaE] = useState(String(vychozi.lhutaEskalace))
  const [retence, setRetence] = useState(String(vychozi.retenceMesice))
  const [maxV, setMaxV] = useState(String(vychozi.maxVyloucenych))
  const [hotovo, setHotovo] = useState(false)
  const { chyba, pracuji, spustit } = useAkce()

  const prepnout = (id: string) => setUzky((u) => (u.includes(id) ? u.filter((x) => x !== id) : [...u, id]))

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-sm font-medium text-gray-700 dark:text-stone-300">
          „Komu se svěřit“ — koho formulář nabízí ({uzky.length})
        </p>
        <p className="mb-2 text-xs text-gray-500">Pisatel může vždy vybrat i kohokoli jiného ze všech zaměstnanců.</p>
        <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-gray-200 p-2 sm:grid-cols-2 dark:border-stone-700">
          {lide.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-stone-300">
              <input type="checkbox" checked={uzky.includes(c.id)} onChange={() => prepnout(c.id)} />
              {c.jmeno}{c.popisek ? <span className="text-xs text-gray-400">({c.popisek})</span> : null}
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium text-gray-700 dark:text-stone-300">Náhradníci v pořadí (aspoň 2)</p>
        <p className="mb-2 text-xs text-gray-500">
          Nastoupí, když pisatel vyloučí metodika, nebo když podnět čeká příliš dlouho.
        </p>
        <div className="flex flex-wrap gap-3">
          {[0, 1, 2].map((i) => (
            <label key={i} className={popis}>
              {i + 1}. náhradník{i === 2 ? ' (nepovinný)' : ''}
              <select
                className={vstup}
                value={nahr[i]}
                onChange={(e) => setNahr((n) => n.map((x, j) => (j === i ? e.target.value : x)))}
              >
                <option value="">—</option>
                {lide.map((c) => <option key={c.id} value={c.id}>{c.jmeno}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className={popis}>
          Připomínka po (školních dnech)
          <input type="number" min={1} max={10} className={`${vstup} w-24`} value={lhutaP} onChange={(e) => setLhutaP(e.target.value)} />
        </label>
        <label className={popis}>
          Eskalace po (školních dnech)
          <input type="number" min={2} max={20} className={`${vstup} w-24`} value={lhutaE} onChange={(e) => setLhutaE(e.target.value)} />
        </label>
        <label className={popis}>
          Uchovat po uzavření (měsíců)
          <input type="number" min={1} max={60} className={`${vstup} w-24`} value={retence} onChange={(e) => setRetence(e.target.value)} />
        </label>
        <label className={popis}>
          Max. vyloučených osob
          <input type="number" min={0} max={5} className={`${vstup} w-24`} value={maxV} onChange={(e) => setMaxV(e.target.value)} />
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pracuji}
          onClick={() =>
            spustit(
              () =>
                ulozitNastaveni({
                  uzkySeznam: uzky,
                  nahradnici: nahr.filter(Boolean),
                  lhutaPripominka: Number(lhutaP),
                  lhutaEskalace: Number(lhutaE),
                  retenceMesice: Number(retence),
                  maxVyloucenych: Number(maxV),
                }),
              () => setHotovo(true),
            )
          }
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Ukládám…' : 'Uložit nastavení'}
        </button>
        {hotovo && !chyba && <span className="text-sm text-emerald-700">Uloženo.</span>}
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

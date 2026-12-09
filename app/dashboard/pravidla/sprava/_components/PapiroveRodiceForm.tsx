'use client'

// R-2: papírové potvrzení zákonných zástupců podle podepsané listiny —
// výběr rodičů (filtr třída, „všichni nepotvrzení“) nebo osoba mimo Nilsson.

import { useMemo, useState } from 'react'
import { zapisPapiroveRodic } from '../actions'
import { Chyba, popisek, tlacitko, useAkce, vstup } from './ui'

export type RodicVolba = { id: string; jmeno: string; deti: string; tridy: string[]; potvrdil: boolean }

export function PapiroveRodiceForm({ verzeId, rodice, tridy, dnes }: { verzeId: string; rodice: RodicVolba[]; tridy: string[]; dnes: string }) {
  const [vybrani, setVybrani] = useState<string[]>([])
  const [trida, setTrida] = useState('')
  const [externi, setExterni] = useState(false)
  const [jmeno, setJmeno] = useState('')
  const [datum, setDatum] = useState(dnes)
  const [poznamka, setPoznamka] = useState('')
  const [hlaseni, setHlaseni] = useState<string | null>(null)
  const { chyba, pracuji, spustit } = useAkce()

  const viditelni = useMemo(() => (trida ? rodice.filter((r) => r.tridy.includes(trida)) : rodice), [rodice, trida])
  const nepotvrzeni = viditelni.filter((r) => !r.potvrdil)
  const prepni = (id: string) => setVybrani((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        setHlaseni(null)
        spustit(
          () => zapisPapiroveRodic(verzeId, externi ? { guardianIds: [], jmeno, datum, poznamka } : { guardianIds: vybrani, datum, poznamka }),
          (r) => {
            if (r.ok) {
              setHlaseni(`Zapsáno ${r.data.zapsano}${r.data.preskoceno ? `, přeskočeno ${r.data.preskoceno} (už potvrdili)` : ''}.`)
              setVybrani([])
              setJmeno('')
            }
          },
        )
      }}
    >
      <div className="flex gap-4 text-sm text-gray-700 dark:text-stone-300">
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={!externi} onChange={() => setExterni(false)} /> Zákonní zástupci
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={externi} onChange={() => setExterni(true)} /> Osoba mimo Nilsson
        </label>
      </div>

      {externi ? (
        <label className={popisek}>
          Jméno a příjmení
          <input className={vstup} value={jmeno} onChange={(e) => setJmeno(e.target.value)} required maxLength={200} />
        </label>
      ) : (
        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
            <span className="flex items-center gap-2">
              Třída
              <select className="rounded border border-gray-300 px-1.5 py-0.5 dark:border-stone-600 dark:bg-stone-800" value={trida} onChange={(e) => setTrida(e.target.value)}>
                <option value="">všechny</option>
                {tridy.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              · vybráno {vybrani.length}
            </span>
            <button
              type="button"
              className="text-teal-700 hover:underline dark:text-teal-400"
              onClick={() => setVybrani((v) => [...new Set([...v, ...nepotvrzeni.map((r) => r.id)])])}
            >
              vybrat všechny, kdo ještě nepotvrdili ({nepotvrzeni.length})
            </button>
          </div>
          <div className="max-h-64 space-y-0.5 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-stone-700">
            {viditelni.map((r) => (
              <label key={r.id} className={`flex items-start gap-2 text-sm ${r.potvrdil ? 'text-gray-400' : 'text-gray-700 dark:text-stone-300'}`}>
                <input className="mt-1" type="checkbox" checked={vybrani.includes(r.id)} onChange={() => prepni(r.id)} disabled={r.potvrdil} />
                <span>
                  {r.jmeno}
                  {r.potvrdil && <span className="text-xs"> ✓</span>}
                  <span className="block text-xs text-gray-500">{r.deti}</span>
                </span>
              </label>
            ))}
            {viditelni.length === 0 && <p className="text-sm text-gray-500">Nikdo.</p>}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={popisek}>
          Datum seznámení (z listiny)
          <input className={vstup} type="date" max={dnes} value={datum} onChange={(e) => setDatum(e.target.value)} required />
        </label>
        <label className={`${popisek} sm:col-span-2`}>
          Poznámka (nepovinné)
          <input
            className={vstup}
            placeholder="např. podpis na třídních schůzkách 15. 9. 2026"
            value={poznamka}
            onChange={(e) => setPoznamka(e.target.value)}
            maxLength={1000}
          />
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" className={tlacitko} disabled={pracuji || (!externi && !vybrani.length)}>
          {pracuji ? 'Zapisuji…' : 'Zapsat papírové potvrzení'}
        </button>
        {hlaseni && <span className="text-sm text-teal-700 dark:text-teal-400">{hlaseni}</span>}
      </div>
      <Chyba text={chyba} />
    </form>
  )
}

'use client'

// Zápis papírových potvrzení (PRD D14, O4, O6): více zaměstnanců jedním datem,
// nebo jedna osoba bez záznamu v Nilssonu (externista).

import { useState } from 'react'
import { zapisPapirove } from '../actions'
import { Chyba, popisek, tlacitko, useAkce, vstup } from './ui'

type Clovek = { id: string; jmeno: string; potvrdil: boolean }

export function PapiroveForm({ verzeId, lide, dnes }: { verzeId: string; lide: Clovek[]; dnes: string }) {
  const [vybrani, setVybrani] = useState<string[]>([])
  const [externi, setExterni] = useState(false)
  const [jmeno, setJmeno] = useState('')
  const [funkce, setFunkce] = useState('')
  const [datum, setDatum] = useState(dnes)
  const [poznamka, setPoznamka] = useState('')
  const [hlaseni, setHlaseni] = useState<string | null>(null)
  const { chyba, pracuji, spustit } = useAkce()

  const prepni = (id: string) => setVybrani((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  const nepotvrzeni = lide.filter((l) => !l.potvrdil)

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        setHlaseni(null)
        spustit(
          () => zapisPapirove(verzeId, externi ? { staffIds: [], jmeno, funkce, datum, poznamka } : { staffIds: vybrani, datum, poznamka }),
          (r) => {
            if (r.ok) {
              setHlaseni(`Zapsáno ${r.data.zapsano}${r.data.preskoceno ? `, přeskočeno ${r.data.preskoceno} (už potvrdili)` : ''}.`)
              setVybrani([])
              setJmeno('')
              setFunkce('')
            }
          },
        )
      }}
    >
      <div className="flex gap-4 text-sm text-gray-700 dark:text-stone-300">
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={!externi} onChange={() => setExterni(false)} /> Zaměstnanci
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={externi} onChange={() => setExterni(true)} /> Osoba mimo Nilsson
        </label>
      </div>

      {externi ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={popisek}>
            Jméno a příjmení
            <input className={vstup} value={jmeno} onChange={(e) => setJmeno(e.target.value)} required maxLength={200} />
          </label>
          <label className={popisek}>
            Funkce (nepovinné)
            <input className={vstup} value={funkce} onChange={(e) => setFunkce(e.target.value)} maxLength={100} />
          </label>
        </div>
      ) : (
        <div>
          <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
            <span>Vybráno {vybrani.length}</span>
            <button
              type="button"
              className="text-teal-700 hover:underline dark:text-teal-400"
              onClick={() => setVybrani(nepotvrzeni.map((l) => l.id))}
            >
              vybrat všechny, kdo ještě nepotvrdili ({nepotvrzeni.length})
            </button>
          </div>
          <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-gray-200 p-2 sm:grid-cols-2 dark:border-stone-700">
            {lide.map((l) => (
              <label key={l.id} className={`flex items-center gap-2 text-sm ${l.potvrdil ? 'text-gray-400' : 'text-gray-700 dark:text-stone-300'}`}>
                <input type="checkbox" checked={vybrani.includes(l.id)} onChange={() => prepni(l.id)} disabled={l.potvrdil} />
                {l.jmeno}
                {l.potvrdil && <span className="text-xs">✓</span>}
              </label>
            ))}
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
            placeholder="např. podpisový arch ze školení 1. 9. 2025"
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

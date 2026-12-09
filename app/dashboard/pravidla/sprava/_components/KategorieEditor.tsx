'use client'

import { useState } from 'react'
import { smazKategorii, ulozKategorii } from '../actions'
import { Chyba, popisek, tlacitkoSekundarni, useAkce, vstup } from './ui'

type Kategorie = { id: string; nazev: string; poradi: number; pocet: number }

function Radek({ k }: { k: Kategorie }) {
  const [nazev, setNazev] = useState(k.nazev)
  const [poradi, setPoradi] = useState(String(k.poradi))
  const { chyba, pracuji, spustit } = useAkce()
  const zmeneno = nazev !== k.nazev || poradi !== String(k.poradi)
  return (
    <li className="flex flex-wrap items-center gap-2">
      <input className={`${vstup} w-16`} type="number" value={poradi} onChange={(e) => setPoradi(e.target.value)} aria-label="Pořadí" />
      <input className={`${vstup} flex-1 min-w-40`} value={nazev} onChange={(e) => setNazev(e.target.value)} aria-label="Název" />
      <span className="text-xs text-gray-400">{k.pocet} dok.</span>
      {zmeneno && (
        <button className={tlacitkoSekundarni} disabled={pracuji} onClick={() => spustit(() => ulozKategorii(k.id, nazev, Number(poradi)))}>
          Uložit
        </button>
      )}
      {k.pocet === 0 && (
        <button
          className="text-xs text-red-600 hover:underline disabled:opacity-50"
          disabled={pracuji}
          onClick={() => window.confirm(`Smazat kategorii „${k.nazev}"?`) && spustit(() => smazKategorii(k.id))}
        >
          smazat
        </button>
      )}
      <Chyba text={chyba} />
    </li>
  )
}

export function KategorieEditor({ kategorie }: { kategorie: Kategorie[] }) {
  const [nova, setNova] = useState('')
  const { chyba, pracuji, spustit } = useAkce()
  const dalsiPoradi = (kategorie.at(-1)?.poradi ?? 0) + 10
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {kategorie.map((k) => (
          <Radek key={`${k.id}:${k.nazev}:${k.poradi}`} k={k} />
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          spustit(() => ulozKategorii(null, nova, dalsiPoradi), () => setNova(''))
        }}
      >
        <label className={`${popisek} flex-1`}>
          Nová kategorie
          <input className={vstup} value={nova} onChange={(e) => setNova(e.target.value)} maxLength={100} />
        </label>
        <button type="submit" className={tlacitkoSekundarni} disabled={pracuji || !nova.trim()}>
          Přidat
        </button>
      </form>
      <Chyba text={chyba} />
    </div>
  )
}

'use client'

// Editor kontrolních otázek hlavní verze (F3/K1). Nic se neukládá, dokud
// ředitel neklikne „Uložit otázky" — návrh AI (K3) se sem jen předvyplní.

import { useState } from 'react'
import { MAX_MOZNOSTI, MAX_OTAZEK, zFormulare, type Otazka, type ZdrojOtazky } from '@/lib/pravidla/kviz'
import { navrhnoutOtazkyAI, ulozOtazky } from '../actions'
import { Chyba, popisek, tlacitko, tlacitkoNebezpecne, tlacitkoSekundarni, useAkce, vstup } from './ui'

type Radek = { klic: number; text: string; moznosti: string[]; spravna: number; vysvetleni: string; zdroj: ZdrojOtazky }

let dalsiKlic = 1
const prazdna = (): Radek => ({ klic: dalsiKlic++, text: '', moznosti: ['', '', '', ''], spravna: 0, vysvetleni: '', zdroj: 'rucne' })
const zOtazky = (o: Otazka): Radek => ({
  klic: dalsiKlic++,
  text: o.text,
  moznosti: [...o.moznosti, ...Array(MAX_MOZNOSTI - o.moznosti.length).fill('')],
  spravna: o.spravna,
  vysvetleni: o.vysvetleni ?? '',
  zdroj: o.zdroj ?? 'rucne',
})

export function KvizEditor({ verzeId, otazky }: { verzeId: string; otazky: Otazka[] }) {
  const [radky, setRadky] = useState<Radek[]>(() => otazky.map(zOtazky))
  const [zmeneno, setZmeneno] = useState(false)
  const [ulozeno, setUlozeno] = useState<string | null>(null)
  const { chyba, pracuji, spustit } = useAkce()
  const ai = useAkce()

  function navrhni() {
    if (radky.some((r) => r.text.trim()) && !confirm('Návrh AI nahradí otázky v editoru (uložené zůstanou, dokud neuložíte). Pokračovat?')) return
    ai.spustit(
      () => navrhnoutOtazkyAI(verzeId),
      (r) => {
        if (!r.ok || !('data' in r)) return
        setRadky(r.data.otazky.map(zOtazky))
        setZmeneno(true)
        setUlozeno('Návrh AI je v editoru — projděte ho, upravte a uložte.')
      },
    )
  }

  function uprav(i: number, zmena: Partial<Radek>) {
    setRadky((r) =>
      r.map((x, j) => (j === i ? { ...x, ...zmena, zdroj: x.zdroj === 'ai' && (zmena.text !== undefined || zmena.moznosti || zmena.vysvetleni !== undefined) ? 'ai_upraveno' : x.zdroj } : x)),
    )
    setZmeneno(true)
    setUlozeno(null)
  }
  function presun(i: number, o: number) {
    setRadky((r) => {
      const n = [...r]
      ;[n[i], n[i + o]] = [n[i + o], n[i]]
      return n
    })
    setZmeneno(true)
  }

  function uloz() {
    const data = radky.map((r) => zFormulare(r.text, r.moznosti, r.spravna, r.vysvetleni, r.zdroj))
    spustit(
      () => ulozOtazky(verzeId, data),
      (r) => {
        setZmeneno(false)
        setUlozeno(r.ok && 'data' in r ? (r.data.pocet ? `Uloženo (${r.data.pocet} ${r.data.pocet === 1 ? 'otázka' : r.data.pocet < 5 ? 'otázky' : 'otázek'}).` : 'Kvíz vypnut.') : null)
      },
    )
  }

  return (
    <div className="space-y-4">
      {radky.length === 0 && (
        <p className="text-sm text-gray-500">
          Bez otázek — zaměstnanec dokument jen dočte a potvrdí. S otázkami musí před potvrzením správně odpovědět.
        </p>
      )}

      {radky.map((r, i) => (
        <fieldset key={r.klic} className="space-y-2 rounded-lg border border-gray-200 p-3 dark:border-stone-700">
          <legend className="flex items-center gap-2 px-1 text-xs font-semibold text-gray-600 dark:text-stone-400">
            Otázka {i + 1}
            {r.zdroj !== 'rucne' && <span className="font-normal text-gray-400">({r.zdroj === 'ai' ? 'návrh AI' : 'upravený návrh AI'})</span>}
          </legend>
          <label className={popisek}>
            Otázka
            <textarea className={vstup} rows={2} maxLength={500} value={r.text} onChange={(e) => uprav(i, { text: e.target.value })} />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-gray-600 dark:text-stone-400">Možnosti (vyplňte 2–4, označte správnou)</span>
            {r.moznosti.map((m, j) => (
              <label key={j} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`spravna-${r.klic}`}
                  checked={r.spravna === j}
                  onChange={() => uprav(i, { spravna: j })}
                  className="accent-teal-600"
                  aria-label={`Možnost ${j + 1} je správná`}
                />
                <input
                  className={`${vstup} flex-1`}
                  maxLength={500}
                  placeholder={j < 2 ? `Možnost ${j + 1}` : `Možnost ${j + 1} (nepovinná)`}
                  value={m}
                  onChange={(e) => uprav(i, { moznosti: r.moznosti.map((x, k) => (k === j ? e.target.value : x)) })}
                />
              </label>
            ))}
          </div>
          <label className={popisek}>
            Proč (nepovinné — zobrazí se až po správné odpovědi)
            <input className={vstup} maxLength={500} value={r.vysvetleni} onChange={(e) => uprav(i, { vysvetleni: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={tlacitkoSekundarni} disabled={i === 0} onClick={() => presun(i, -1)}>
              ↑ Výš
            </button>
            <button type="button" className={tlacitkoSekundarni} disabled={i === radky.length - 1} onClick={() => presun(i, 1)}>
              ↓ Níž
            </button>
            <button
              type="button"
              className={tlacitkoNebezpecne}
              onClick={() => {
                setRadky((x) => x.filter((_, j) => j !== i))
                setZmeneno(true)
              }}
            >
              Odebrat
            </button>
          </div>
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        {radky.length < MAX_OTAZEK && (
          <button
            type="button"
            className={tlacitkoSekundarni}
            onClick={() => {
              setRadky((x) => [...x, prazdna()])
              setZmeneno(true)
            }}
          >
            + Přidat otázku
          </button>
        )}
        <button type="button" className={tlacitkoSekundarni} disabled={ai.pracuji || pracuji} onClick={navrhni}>
          {ai.pracuji ? 'AI čte dokument… (až 1 min)' : '✨ Navrhnout otázky (AI)'}
        </button>
        <button type="button" className={tlacitko} disabled={pracuji || ai.pracuji || !zmeneno} onClick={uloz}>
          {pracuji ? 'Ukládám…' : 'Uložit otázky'}
        </button>
        {zmeneno && !pracuji && <span className="text-xs text-amber-700 dark:text-amber-400">Neuložené změny</span>}
        {ulozeno && <span className="text-xs text-teal-700 dark:text-teal-400">{ulozeno}</span>}
      </div>
      <Chyba text={chyba} />
      <Chyba text={ai.chyba} />
      <p className="text-xs text-gray-500">
        Návrh AI pošle PDF dokumentu ke zpracování službě Claude (Anthropic); dokument by neměl obsahovat osobní údaje.
        Otázky vždy zkontrolujte — správná odpověď musí odpovídat textu dokumentu.
      </p>
    </div>
  )
}

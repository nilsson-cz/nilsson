'use client'

import { useState } from 'react'
import { useAkce } from '../useAkce'
import { eskalovat, odpovedet, poznamka, vyradit, zmenitStav, zmenitTema } from '../actions'
import { SABLONY } from '@/lib/duvera/sablony'
import { TEMATA, type Tema } from '@/lib/duvera/temata'

type Stav = 'novy' | 'resi_se' | 'uzavreno'
const sel = 'rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800'

export function OvladaniPodnetu({ id, stav, tema, vyrazeno }: { id: string; stav: Stav; tema: Tema | null; vyrazeno: boolean }) {
  const { chyba, pracuji, spustit } = useAkce()
  return (
    <div className="flex flex-wrap items-center gap-3">
      {vyrazeno && (
        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-300">
          vyřazeno jako nevhodné
        </span>
      )}
      <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-stone-300">
        Stav
        <select className={sel} value={stav} disabled={pracuji} onChange={(e) => spustit(() => zmenitStav(id, e.target.value as Stav))}>
          <option value="novy">Nový</option>
          <option value="resi_se">Řeší se</option>
          <option value="uzavreno">Uzavřeno</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-stone-300">
        Téma
        <select className={sel} value={tema ?? ''} disabled={pracuji} onChange={(e) => spustit(() => zmenitTema(id, e.target.value as Tema | ''))}>
          <option value="">—</option>
          {TEMATA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {chyba && <span className="text-sm text-red-600">{chyba}</span>}
    </div>
  )
}

export function PsaniOdpovedi({ id, papir, prvniOdpoved }: { id: string; papir: boolean; prvniOdpoved: boolean }) {
  const [rezim, setRezim] = useState<'odpoved' | 'poznamka'>(papir ? 'poznamka' : 'odpoved')
  const [text, setText] = useState('')
  const { chyba, pracuji, spustit } = useAkce()

  return (
    <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
      <div className="flex gap-2 text-sm">
        {!papir && (
          <button type="button" onClick={() => setRezim('odpoved')} className={rezim === 'odpoved' ? 'font-semibold text-emerald-700' : 'text-gray-500'}>
            Odpověď pisateli
          </button>
        )}
        <button type="button" onClick={() => setRezim('poznamka')} className={rezim === 'poznamka' ? 'font-semibold text-amber-700' : 'text-gray-500'}>
          Interní poznámka
        </button>
      </div>

      {rezim === 'odpoved' && prvniOdpoved && (
        <div className="flex flex-wrap gap-2">
          {SABLONY.map((s) => (
            <button key={s.nazev} type="button" onClick={() => setText(s.text)} className="rounded-full border border-gray-300 px-2.5 py-0.5 text-xs text-gray-600 hover:bg-gray-50 dark:border-stone-600 dark:text-stone-300">
              {s.nazev}
            </button>
          ))}
        </div>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        maxLength={5000}
        placeholder={rezim === 'odpoved' ? 'Pisatel uvidí vaše jméno a text.' : 'Vidí jen čtenáři podnětu, pisatel ne.'}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-800"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pracuji || !text.trim()}
          onClick={() => spustit(() => (rezim === 'odpoved' ? odpovedet(id, text) : poznamka(id, text)), () => setText(''))}
          className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${rezim === 'odpoved' ? 'bg-emerald-700' : 'bg-amber-600'}`}
        >
          {pracuji ? 'Ukládám…' : rezim === 'odpoved' ? 'Odeslat odpověď' : 'Uložit poznámku'}
        </button>
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

/**
 * Vyřazení nevhodného příspěvku (metodika: urážlivé příspěvky se vyřazují).
 * Pisatel webové zprávy dostane systémovou zprávu s nepovinným důvodem.
 */
export function Vyrazeni({ id, papir }: { id: string; papir: boolean }) {
  const [otevreno, setOtevreno] = useState(false)
  const [duvod, setDuvod] = useState('')
  const { chyba, pracuji, spustit } = useAkce()

  if (!otevreno) {
    return (
      <button type="button" onClick={() => setOtevreno(true)} className="text-sm text-red-700 hover:underline dark:text-red-400">
        Vyřadit jako nevhodné…
      </button>
    )
  }
  return (
    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
      <p className="text-sm text-gray-700 dark:text-stone-300">
        Jen pro zjevně urážlivé nebo nesmyslné zprávy. Podnět se uzavře a v měsíční zprávě se započítá jako vyřazený.
        {papir ? '' : ' Pisatel uvidí zprávu, že jsme ji vyřadili, a pozvání napsat znovu.'} Kdykoli ho můžete znovu otevřít.
        Pokud za urážkou může být skutečný problém, raději odpovězte.
      </p>
      {!papir && (
        <input
          type="text"
          maxLength={300}
          value={duvod}
          onChange={(e) => setDuvod(e.target.value)}
          placeholder="Důvod pro pisatele (nepovinné), např. obsahuje jen urážky"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-800"
        />
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pracuji}
          onClick={() => spustit(() => vyradit(id, duvod), () => { setOtevreno(false); setDuvod('') })}
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Vyřazuji…' : 'Vyřadit'}
        </button>
        <button type="button" onClick={() => setOtevreno(false)} className="text-sm text-gray-500">Zrušit</button>
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

/** Přizvání dalšího čtenáře (F3). Pisatel uvidí jméno a vzkaz jako systémovou zprávu. */
export function Eskalace({ id, kandidati }: { id: string; kandidati: { id: string; jmeno: string; popisek: string | null }[] }) {
  const [otevreno, setOtevreno] = useState(false)
  const [kdo, setKdo] = useState('')
  const [vzkaz, setVzkaz] = useState('')
  const { chyba, pracuji, spustit } = useAkce()

  if (!otevreno) {
    return (
      <button type="button" onClick={() => setOtevreno(true)} className="text-sm text-violet-700 hover:underline dark:text-violet-400">
        + Přizvat dalšího čtenáře
      </button>
    )
  }
  return (
    <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50 p-4 dark:border-violet-900 dark:bg-violet-950/40">
      <p className="text-sm text-gray-700 dark:text-stone-300">
        Pisatel uvidí, že se ke zprávě přidal(a) nový čtenář, i se jménem. Vyloučené osoby v nabídce nejsou.
      </p>
      <select className={sel} value={kdo} onChange={(e) => setKdo(e.target.value)}>
        <option value="">— vyberte —</option>
        {kandidati.map((k) => (
          <option key={k.id} value={k.id}>{k.jmeno}{k.popisek ? ` (${k.popisek})` : ''}</option>
        ))}
      </select>
      <input
        type="text"
        maxLength={500}
        value={vzkaz}
        onChange={(e) => setVzkaz(e.target.value)}
        placeholder="Vzkaz pro pisatele (nepovinné), např. Paní Nováková ti pomůže s …"
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-800"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pracuji || !kdo}
          onClick={() => spustit(() => eskalovat(id, kdo, vzkaz), () => { setOtevreno(false); setKdo(''); setVzkaz('') })}
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pracuji ? 'Přidávám…' : 'Přizvat'}
        </button>
        <button type="button" onClick={() => setOtevreno(false)} className="text-sm text-gray-500">Zrušit</button>
        {chyba && <span className="text-sm text-red-600">{chyba}</span>}
      </div>
    </div>
  )
}

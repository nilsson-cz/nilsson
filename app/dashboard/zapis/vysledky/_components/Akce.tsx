'use client'

// Klientské ovládání stránky Výsledky: kapacita, losování, návrhy, zveřejnění.

import { useState } from 'react'
import {
  losovat, navrhnoutPodlePoradi, ulozitKapacitu, ulozitNavrh, zverejnitVysledky,
} from '@/app/actions/enrollment-komise'
import { NAVRH_LABELS, type EnrollmentRozhodnuti } from '@/lib/enrollment/rozhodnuti'
import { Chyba, pole, tlacitko, tlacitkoHlavni } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'

export function Kapacita({ kapacita, zamceno }: { kapacita: number; zamceno: boolean }) {
  const [hodnota, setHodnota] = useState(String(kapacita))
  const { pending, error, spustit } = useAkce()
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); spustit(() => ulozitKapacitu(Number(hodnota))) }}>
      <label className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
        Počet míst
        <input type="number" min={1} max={200} value={hodnota} disabled={zamceno} onChange={(e) => setHodnota(e.target.value)} className={`${pole} w-20`} />
        {!zamceno && Number(hodnota) !== kapacita && <button type="submit" className={tlacitko} disabled={pending}>Uložit</button>}
      </label>
      <Chyba text={error} />
    </form>
  )
}

export function Losovani() {
  const [pritomni, setPritomni] = useState('')
  const { pending, error, spustit } = useAkce()
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (confirm('Los jde provést jen jednou a výsledek nejde změnit. Losovat?')) spustit(() => losovat(pritomni))
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input aria-label="Kdo je u losování" placeholder="Kdo je u losování (jména)" value={pritomni} onChange={(e) => setPritomni(e.target.value)} className={`${pole} w-80 max-w-full`} />
        <button type="submit" className={tlacitkoHlavni} disabled={pending || !pritomni.trim()}>{pending ? 'Losuji…' : 'Losovat'}</button>
      </div>
      <Chyba text={error} />
    </form>
  )
}

export function NavrhnoutVse({ prepise }: { prepise: boolean }) {
  const { pending, error, spustit } = useAkce()
  return (
    <div className="space-y-2">
      <button
        type="button" className={tlacitkoHlavni} disabled={pending}
        onClick={() => { if (!prepise || confirm('Přepsat dosavadní návrhy u dětí v pořadí?')) spustit(navrhnoutPodlePoradi) }}
      >
        {pending ? 'Ukládám…' : 'Navrhnout podle pořadí'}
      </button>
      <Chyba text={error} />
    </div>
  )
}

export function Navrh({ id, jmeno, navrh }: { id: string; jmeno: string; navrh: EnrollmentRozhodnuti | null }) {
  const { pending, error, spustit } = useAkce()
  return (
    <div>
      <select
        aria-label={`Návrh rozhodnutí, ${jmeno}`} className={pole} disabled={pending} value={navrh ?? ''}
        onChange={(e) => { const n = (e.target.value || null) as EnrollmentRozhodnuti | null; spustit(() => ulozitNavrh(id, n)) }}
      >
        <option value="">bez návrhu</option>
        {Object.entries(NAVRH_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <Chyba text={error} />
    </div>
  )
}

export function Zverejnit({ brani, prijato, celkem }: { brani: string[]; prijato: number; celkem: number }) {
  const [otevreno, setOtevreno] = useState(false)
  const [rozumim, setRozumim] = useState(false)
  const { pending, error, spustit } = useAkce()

  if (brani.length > 0) {
    return <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{brani.map((b) => <li key={b}>{b}</li>)}</ul>
  }
  if (!otevreno) {
    return (
      <button type="button" className={tlacitkoHlavni} onClick={() => { setRozumim(false); setOtevreno(true) }}>
        Vydat rozhodnutí a zveřejnit…
      </button>
    )
  }
  return (
    <div className="space-y-3 text-sm text-gray-700">
      <ul className="list-disc space-y-1 pl-5">
        <li>Vydá se {celkem} rozhodnutí, z toho přijatých: <strong>{prijato}</strong>.</li>
        <li>Přijaté děti se založí jako žáci školy.</li>
        <li>Rodiče od té chvíle uvidí výsledek u své žádosti. E-mail se neposílá.</li>
        <li>Potom stáhněte seznam a ještě dnes ho vyvěste ve škole i na webu.</li>
      </ul>
      <label className="flex items-center gap-2">
        <input type="checkbox" className="rounded" checked={rozumim} onChange={(e) => setRozumim(e.target.checked)} />
        Rozumím, že zveřejnění nejde vrátit.
      </label>
      <Chyba text={error} />
      <div className="flex gap-2">
        <button
          type="button" disabled={!rozumim || pending} onClick={() => spustit(() => zverejnitVysledky(prijato))}
          className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
        >
          {pending ? 'Vydávám…' : 'Vydat a zveřejnit'}
        </button>
        <button type="button" className={tlacitko} disabled={pending} onClick={() => setOtevreno(false)}>Zrušit</button>
      </div>
    </div>
  )
}

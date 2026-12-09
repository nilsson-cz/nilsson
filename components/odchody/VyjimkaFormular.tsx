'use client'

/**
 * Formulář jednorázové změny odchodu (migrace 193) — sdílený pro portál rodiče
 * (zdroj „portal") a kartu žáka (personál zapisuje za rodiče: telefon/osobně/e-mail, D8).
 * Zadat lze až do času odchodu; existující změnu na týž den nahradí.
 */

import { useState, useTransition } from 'react'
import { zadatVyjimku } from '@/app/actions/odchody'
import type { VyjimkaZdroj, VyjimkaZpusob } from '@/lib/odchody'

export type VyjimkaFormularTheme = 'portal' | 'dashboard'

const STYL = {
  portal: {
    box: 'rounded-lg border border-(--portal-border) bg-(--portal-surface) p-3 space-y-3',
    label: 'block text-xs font-medium text-(--portal-text-muted) mb-1',
    input: 'w-full border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)',
    hint: 'text-xs text-(--portal-text-subtle)',
    check: 'flex items-start gap-2 text-xs text-(--portal-text-muted)',
    zrusit: 'flex-1 text-sm py-2 rounded-lg border border-(--portal-border-md) text-(--portal-text-muted) disabled:opacity-50',
    ulozit: 'flex-1 text-sm py-2 rounded-lg bg-(--portal-accent) text-white hover:opacity-90 disabled:opacity-50',
  },
  dashboard: {
    box: 'rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3',
    label: 'block text-xs font-medium text-gray-500 mb-1',
    input: 'w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white',
    hint: 'text-xs text-gray-400',
    check: 'flex items-start gap-2 text-xs text-gray-600',
    zrusit: 'flex-1 text-sm py-2 rounded-lg border border-gray-300 text-gray-600 disabled:opacity-50',
    ulozit: 'flex-1 text-sm py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50',
  },
} as const

export default function VyjimkaFormular({
  studentId,
  krestni,
  osoby,
  dnes,
  vychoziCas,
  theme,
  onHotovo,
  onZrusit,
}: {
  studentId: string
  krestni: string
  osoby: { id: string; jmeno: string }[]
  dnes: string
  vychoziCas: string
  theme: VyjimkaFormularTheme
  onHotovo: () => void
  onZrusit: () => void
}) {
  const s = STYL[theme]
  const staff = theme === 'dashboard'
  const [isPending, startTransition] = useTransition()
  const [datum, setDatum] = useState(dnes)
  const [cas, setCas] = useState(vychoziCas)
  const [zpusob, setZpusob] = useState<VyjimkaZpusob>('zz')
  const [osobaId, setOsobaId] = useState(osoby[0]?.id ?? '')
  const [jinaJmeno, setJinaJmeno] = useState('')
  const [jinaTelefon, setJinaTelefon] = useState('')
  const [jinaVztah, setJinaVztah] = useState('')
  const [poznamka, setPoznamka] = useState('')
  const [zdroj, setZdroj] = useState<VyjimkaZdroj>(staff ? 'telefon' : 'portal')
  const [prohlaseni, setProhlaseni] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function ulozit() {
    setError(null)
    if (zpusob === 'samo' && !staff && !prohlaseni) {
      return setError('Potvrďte prosím, že dítě smí ten den odejít samo.')
    }
    startTransition(async () => {
      const res = await zadatVyjimku({
        studentId, datum, cas, zpusob,
        osobaId: zpusob === 'osoba' ? osobaId || null : null,
        jinaJmeno, jinaTelefon, jinaVztah, poznamka, zdroj,
      })
      if (!res.success) return setError(res.error)
      onHotovo()
    })
  }

  return (
    <div className={s.box}>
      <div className="flex flex-wrap gap-2">
        <div className="w-40">
          <label className={s.label} htmlFor={`vd-${studentId}`}>Den</label>
          <input
            id={`vd-${studentId}`}
            type="date"
            min={dnes}
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
            className={s.input}
          />
        </div>
        <div className="w-28">
          <label className={s.label} htmlFor={`vc-${studentId}`}>Čas odchodu</label>
          <input
            id={`vc-${studentId}`}
            type="time"
            value={cas}
            onChange={(e) => setCas(e.target.value)}
            className={s.input}
          />
        </div>
      </div>

      <div>
        <label className={s.label} htmlFor={`vz-${studentId}`}>Jak {krestni} odejde</label>
        <select
          id={`vz-${studentId}`}
          value={zpusob}
          onChange={(e) => setZpusob(e.target.value as VyjimkaZpusob)}
          className={s.input}
        >
          <option value="zz">Vyzvedne zákonný zástupce</option>
          {osoby.length > 0 && <option value="osoba">Vyzvedne pověřená osoba</option>}
          <option value="jina_osoba">Vyzvedne jiná osoba (jen tentokrát)</option>
          <option value="samo">Odejde samo</option>
        </select>
      </div>

      {zpusob === 'osoba' && (
        <div>
          <label className={s.label} htmlFor={`vo-${studentId}`}>Kdo</label>
          <select id={`vo-${studentId}`} value={osobaId} onChange={(e) => setOsobaId(e.target.value)} className={s.input}>
            {osoby.map((o) => <option key={o.id} value={o.id}>{o.jmeno}</option>)}
          </select>
        </div>
      )}

      {zpusob === 'jina_osoba' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input
              placeholder="Jméno a příjmení"
              value={jinaJmeno}
              onChange={(e) => setJinaJmeno(e.target.value)}
              className={`${s.input} flex-1 min-w-40`}
              aria-label="Jméno jiné osoby"
            />
            <input
              placeholder="Telefon"
              type="tel"
              value={jinaTelefon}
              onChange={(e) => setJinaTelefon(e.target.value)}
              className={`${s.input} w-40`}
              aria-label="Telefon jiné osoby"
            />
          </div>
          <input
            placeholder="Vztah k dítěti (nepovinné, např. teta)"
            value={jinaVztah}
            onChange={(e) => setJinaVztah(e.target.value)}
            className={s.input}
            aria-label="Vztah k dítěti"
          />
          <p className={s.hint}>Osoba se při vyzvedávání prokáže dokladem totožnosti.</p>
        </div>
      )}

      {zpusob === 'samo' && !staff && (
        <label className={s.check}>
          <input type="checkbox" checked={prohlaseni} onChange={(e) => setProhlaseni(e.target.checked)} className="mt-0.5" />
          <span>
            Jako zákonný zástupce souhlasím, že {krestni} ten den odejde ze školy samo. Beru na vědomí, že po odchodu
            ze školy za dítě škola neodpovídá.
          </span>
        </label>
      )}

      {staff && (
        <div>
          <label className={s.label} htmlFor={`vs-${studentId}`}>Rodič změnu sdělil</label>
          <select id={`vs-${studentId}`} value={zdroj} onChange={(e) => setZdroj(e.target.value as VyjimkaZdroj)} className={s.input}>
            <option value="telefon">telefonicky</option>
            <option value="osobne">osobně</option>
            <option value="email">e-mailem</option>
          </select>
          <p className={`${s.hint} mt-1`}>Změna bude rovnou převzatá vámi; zákonní zástupci dostanou kopii e-mailem.</p>
        </div>
      )}

      <div>
        <label className={s.label} htmlFor={`vp-${studentId}`}>Poznámka (nepovinné)</label>
        <input
          id={`vp-${studentId}`}
          value={poznamka}
          onChange={(e) => setPoznamka(e.target.value)}
          className={s.input}
          maxLength={300}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onZrusit} disabled={isPending} className={s.zrusit}>Zpět</button>
        <button type="button" onClick={ulozit} disabled={isPending} className={s.ulozit}>
          {isPending ? 'Ukládám…' : 'Uložit změnu'}
        </button>
      </div>
    </div>
  )
}

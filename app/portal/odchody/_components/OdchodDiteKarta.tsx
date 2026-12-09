'use client'

/**
 * Trvalé nastavení odchodu jednoho dítěte — týden po dnech (čas + způsob + osoba)
 * a nad ním jednorázové změny (VyjimkySekce, migrace 193).
 * Uložení vytvoří novou verzi pověření (písemné sdělení ZZ o způsobu odchodu).
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ulozitOdchodPovereni } from '@/app/actions/odchody'
import VyjimkySekce from './VyjimkySekce'
import {
  DNY,
  ZPUSOB_LABEL,
  type OdchodDite,
  type OdchodNastaveniPortal,
  type OdchodPravidlo,
  type OdchodZpusob,
  type PoverenaOsoba,
} from '@/lib/odchody'

/** Řádek editoru; aktivni = false → pro tento den nic nezadávat. */
type Radek = { den: number; aktivni: boolean; cas: string; zpusob: OdchodZpusob; osoba_id: string }

const VYCHOZI_CAS = '15:30'

function radkyZPovereni(dite: OdchodDite): Radek[] {
  return DNY.map(({ den }) => {
    const p = dite.povereni?.pravidla.find((r) => r.den === den)
    return p
      ? { den, aktivni: true, cas: p.cas, zpusob: p.zpusob, osoba_id: p.osoba_id ?? '' }
      : { den, aktivni: !dite.povereni, cas: VYCHOZI_CAS, zpusob: 'zz' as const, osoba_id: '' }
  })
}

function formatDatum(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${parseInt(d, 10)}. ${parseInt(m, 10)}. ${y}`
}

function popisRadku(p: OdchodPravidlo, osoby: PoverenaOsoba[]): string {
  if (p.zpusob === 'osoba') {
    const o = osoby.find((x) => x.id === p.osoba_id)
    return o ? `vyzvedne ${o.jmeno}` : 'vyzvedne některá z pověřených osob'
  }
  return ZPUSOB_LABEL[p.zpusob]
}

export default function OdchodDiteKarta({
  dite,
  osoby,
  nastaveni,
}: {
  dite: OdchodDite
  osoby: PoverenaOsoba[]
  nastaveni: OdchodNastaveniPortal | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const [radky, setRadky] = useState<Radek[]>(() => radkyZPovereni(dite))
  const [prohlaseni, setProhlaseni] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const p = dite.povereni
  const jmeno = `${dite.first_name} ${dite.last_name}`

  function zmenit(den: number, zmena: Partial<Radek>) {
    setRadky((rs) => rs.map((r) => (r.den === den ? { ...r, ...zmena } : r)))
  }

  function jakoPondeli() {
    const po = radky[0]
    setRadky((rs) => rs.map((r) => ({ ...r, aktivni: po.aktivni, cas: po.cas, zpusob: po.zpusob, osoba_id: po.osoba_id })))
  }

  function otevrit() {
    setRadky(radkyZPovereni(dite))
    setProhlaseni(false)
    setError(null)
    setEditing(true)
  }

  function ulozit() {
    setError(null)
    const pravidla: OdchodPravidlo[] = radky
      .filter((r) => r.aktivni)
      .map((r) => ({ den: r.den, cas: r.cas, zpusob: r.zpusob, osoba_id: r.zpusob === 'osoba' ? (r.osoba_id || null) : null }))
    if (pravidla.length === 0) return setError('Vyplňte odchod aspoň pro jeden den.')
    if (pravidla.some((r) => r.zpusob === 'osoba') && osoby.length === 0) {
      return setError('Nejdřív níže přidejte osobu, která může dítě vyzvedávat.')
    }
    if (!prohlaseni) return setError('Potvrďte prosím prohlášení zákonného zástupce.')

    startTransition(async () => {
      const res = await ulozitOdchodPovereni({ studentId: dite.student_id, pravidla })
      if (!res.success) return setError(res.error)
      setEditing(false)
      router.refresh()
    })
  }

  return (
    <section className="portal-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-(--portal-text)">{jmeno}</h2>
          {p ? (
            <p className="text-xs text-(--portal-text-subtle) mt-0.5">
              Platí od {formatDatum(p.platne_od)}
              {p.potvrdil ? ` · potvrdil(a) ${p.potvrdil}` : p.zdroj === 'staff' ? ' · zadala škola' : ' · převzato z přihlášky do družiny'}
            </p>
          ) : (
            <p className="text-xs text-(--portal-warn) mt-0.5">Zatím nevyplněno — škola neví, jak dítě odchází.</p>
          )}
        </div>
        {!editing && (
          <button
            onClick={otevrit}
            className="text-xs px-3 py-1.5 rounded-lg border border-(--portal-border-md) text-(--portal-text-muted) hover:bg-(--portal-surface-hover) shrink-0"
          >
            {p ? 'Změnit' : 'Vyplnit'}
          </button>
        )}
      </div>

      {/* Jednorázová změna (F2) */}
      {!editing && nastaveni && <VyjimkySekce dite={dite} osoby={osoby} nastaveni={nastaveni} />}

      {/* Režim čtení */}
      {!editing && p && (
        <ul className="divide-y divide-(--portal-border)">
          <li className="pb-1 text-xs font-medium text-(--portal-text-muted)">Obvyklý týden</li>
          {DNY.map(({ den, nazev }) => {
            const r = p.pravidla.find((x) => x.den === den)
            return (
              <li key={den} className="flex items-baseline gap-3 py-1.5 text-sm">
                <span className="w-16 shrink-0 text-(--portal-text-subtle) capitalize">{nazev}</span>
                {r ? (
                  <span className="text-(--portal-text)">
                    <span className="font-medium tabular-nums">{r.cas}</span> · {popisRadku(r, osoby)}
                  </span>
                ) : (
                  <span className="text-(--portal-text-subtle) italic">nezadáno</span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Editor */}
      {editing && (
        <div className="space-y-3">
          <div className="space-y-2">
            {radky.map((r) => {
              const nazev = DNY.find((d) => d.den === r.den)?.nazev ?? ''
              return (
                <div key={r.den} className="rounded-lg border border-(--portal-border) px-3 py-2 space-y-2">
                  <label className="flex items-center gap-2 text-sm text-(--portal-text)">
                    <input
                      type="checkbox"
                      checked={r.aktivni}
                      onChange={(e) => zmenit(r.den, { aktivni: e.target.checked })}
                    />
                    <span className="capitalize font-medium">{nazev}</span>
                  </label>
                  {r.aktivni && (
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="time"
                        value={r.cas}
                        onChange={(e) => zmenit(r.den, { cas: e.target.value })}
                        aria-label={`Čas odchodu – ${nazev}`}
                        className="w-28 border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
                      />
                      <select
                        value={r.zpusob}
                        onChange={(e) => zmenit(r.den, { zpusob: e.target.value as OdchodZpusob })}
                        aria-label={`Způsob odchodu – ${nazev}`}
                        className="flex-1 min-w-44 border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
                      >
                        <option value="zz">Vyzvedne zákonný zástupce</option>
                        <option value="osoba">Vyzvedne pověřená osoba</option>
                        <option value="samo">Odchází samo</option>
                      </select>
                      {r.zpusob === 'osoba' && (
                        <select
                          value={r.osoba_id}
                          onChange={(e) => zmenit(r.den, { osoba_id: e.target.value })}
                          aria-label={`Kdo vyzvedne – ${nazev}`}
                          className="w-full border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
                        >
                          <option value="">Kdokoli z pověřených osob</option>
                          {osoby.map((o) => (
                            <option key={o.id} value={o.id}>{o.jmeno}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <button
            type="button"
            onClick={jakoPondeli}
            className="text-xs text-(--portal-accent) hover:underline"
          >
            Nastavit všechny dny stejně jako pondělí
          </button>

          <label className="flex items-start gap-2 text-xs text-(--portal-text-muted)">
            <input
              type="checkbox"
              checked={prohlaseni}
              onChange={(e) => setProhlaseni(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Jako zákonný zástupce určuji tento způsob odchodu dítěte ze školy. U samostatného odchodu
              beru na vědomí, že po odchodu ze školy za dítě škola neodpovídá.
            </span>
          </label>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => { setEditing(false); setError(null) }}
              disabled={isPending}
              className="flex-1 text-sm py-2 rounded-lg border border-(--portal-border-md) text-(--portal-text-muted) disabled:opacity-50"
            >
              Zrušit
            </button>
            <button
              onClick={ulozit}
              disabled={isPending}
              className="flex-1 text-sm py-2 rounded-lg bg-(--portal-accent) text-white hover:opacity-90 disabled:opacity-50"
            >
              {isPending ? 'Ukládám…' : 'Uložit'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

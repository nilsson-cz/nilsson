'use client'

import { useActionState, useState } from 'react'
import { schvalitNastup, type VysledekAkce } from '@/app/actions/zamestnanci'
import { ROLE, SEKUNDARNI, TYP_ZAMESTNANCE, UVAZEK, type OdhadRole } from '@/lib/zamestnanci/schvaleni'

const pole = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm text-gray-900 dark:text-gray-100'

export default function SchvalitForm({ id, odhad, zacatek, tridy, skolniRok }: {
  id: string
  odhad: OdhadRole
  zacatek: string
  tridy: { id: string; nazev: string }[]
  skolniRok: string
}) {
  const [vysledek, akce, pracuje] = useActionState<VysledekAkce | null, FormData>(schvalitNastup, null)
  const [role, setRole] = useState(odhad.role)

  if (vysledek?.ok) return <p className="text-sm text-emerald-700">{vysledek.info}</p>

  return (
    <form action={akce} onSubmit={(e) => { if (!window.confirm('Schválit nástup a založit zaměstnance?')) e.preventDefault() }}
      className="space-y-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="block text-xs text-gray-600 mb-1">Role v IS</span>
          <select name="role" value={role} onChange={(e) => setRole(e.target.value as typeof role)} className={pole}>
            {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-gray-600 mb-1">Typ zaměstnance</span>
          <select name="typ" defaultValue={odhad.typ} className={pole}>
            {Object.entries(TYP_ZAMESTNANCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-gray-600 mb-1">Úvazek</span>
          <select name="uvazek" defaultValue="full_time" className={pole}>
            {Object.entries(UVAZEK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-gray-600 mb-1">Datum nástupu</span>
          <input type="date" name="employment_start" defaultValue={zacatek} required className={pole} />
        </label>
      </div>

      <fieldset>
        <legend className="text-xs text-gray-600 mb-1">Další role</legend>
        <div className="flex flex-wrap gap-4">
          {Object.entries(SEKUNDARNI).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" name="sekundarni" value={k} defaultChecked={odhad.sekundarni.includes(k)} /> {v}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs text-gray-600 mb-1">
          Třídy ve školním roce {skolniRok}
          {role === 'assistant' && <span className="text-amber-700"> — asistenta přiřaďte ke třídě (matrika počítá typ třídy z asistentů)</span>}
        </legend>
        {tridy.length ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {tridy.map((t) => (
              <label key={t.id} className="flex items-center gap-2">
                <input type="checkbox" name="tridy" value={t.id} /> {t.nazev}
              </label>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-500">Pro tento školní rok nejsou založené žádné třídy.</p>
        )}
      </fieldset>

      <label className="block max-w-sm">
        <span className="block text-xs text-gray-600 mb-1">Discord ID (nepovinné, číslo uživatele)</span>
        <input name="discord" inputMode="numeric" className={pole} placeholder="např. 123456789012345678" />
      </label>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pracuje}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">
          {pracuje ? 'Schvaluji…' : 'Schválit nástup'}
        </button>
        {vysledek && !vysledek.ok && <span className="text-sm text-red-700">{vysledek.chyba}</span>}
      </div>
    </form>
  )
}

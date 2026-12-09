'use client'

// Nahrání nové verze / úprava nezamčené verze (PRD D4–D6, D25; TRD §4.2).
// PDF jde z prohlížeče přímo do Storage přes signed upload URL — server
// actions mají limit 1 MB, PDF může mít až 20 MB.

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { dalsiCislo, formatVerze, type Cislo } from '@/lib/pravidla/cislovani'
import { LHUTA_MAX_DNI, ROLE_VOLBY } from '@/lib/pravidla/vstup'
import { pripravNahrani, ulozVerzi, upravVerzi } from '../actions'
import { Chyba, popisek, tlacitko, vstup } from './ui'

const MAX_B = 20 * 1024 * 1024

export type VerzeHodnoty = {
  vyzaduje_potvrzeni: boolean
  oznaceni: string
  cj: string
  platnost_od: string
  schvalil: string
  popis_zmen: string
  lhuta_dni: string
  cilove_role: string[] // prázdné = všichni
  priorita: boolean
  zverejnit_web: boolean
}

type Props =
  | { rezim: 'nova'; dokumentId: string; posledni: Cislo | null; vychozi: VerzeHodnoty; dnes: string }
  | { rezim: 'uprava'; dokumentId: string; verzeId: string; cislo: Cislo; vychozi: VerzeHodnoty; dnes: string }

export function VerzeForm(props: Props) {
  const router = useRouter()
  const [h, setH] = useState(props.vychozi)
  const [soubor, setSoubor] = useState<File | null>(null)
  const [chyba, setChyba] = useState<string | null>(null)
  const [stav, setStav] = useState<string | null>(null)
  const [pracuji, setPracuji] = useState(false)

  const prvni = props.rezim === 'nova' && !props.posledni
  const cislo = useMemo(
    () =>
      props.rezim === 'nova'
        ? formatVerze(dalsiCislo(props.posledni, prvni || h.vyzaduje_potvrzeni))
        : formatVerze(props.cislo),
    [props, prvni, h.vyzaduje_potvrzeni],
  )

  const nastav = <K extends keyof VerzeHodnoty>(k: K, v: VerzeHodnoty[K]) => setH((x) => ({ ...x, [k]: v }))
  const prepniRoli = (kod: string) =>
    nastav('cilove_role', h.cilove_role.includes(kod) ? h.cilove_role.filter((r) => r !== kod) : [...h.cilove_role, kod])

  async function nahraj(f: File): Promise<string> {
    setStav('Nahrávám PDF…')
    const p = await pripravNahrani(props.dokumentId)
    if (!p.ok) throw new Error(p.error)
    const { error } = await createClient()
      .storage.from('pravidla')
      .uploadToSignedUrl(p.data.path, p.data.token, f, { contentType: 'application/pdf' })
    if (error) throw new Error(`Nahrání selhalo: ${error.message}`)
    return p.data.path
  }

  async function odeslat(e: React.FormEvent) {
    e.preventDefault()
    setChyba(null)
    if (props.rezim === 'nova' && !soubor) return setChyba('Vyberte PDF.')
    if (soubor && soubor.type !== 'application/pdf' && !soubor.name.toLowerCase().endsWith('.pdf'))
      return setChyba('Soubor musí být PDF.')
    if (soubor && soubor.size > MAX_B) return setChyba('PDF je větší než 20 MB.')

    setPracuji(true)
    try {
      const cesta = soubor ? await nahraj(soubor) : null
      setStav('Ověřuji PDF a vkládám QR kód…')
      const meta = { ...h, cilove_role: h.cilove_role }
      if (props.rezim === 'nova') {
        const r = await ulozVerzi(props.dokumentId, cesta!, meta)
        if (!r.ok) throw new Error(r.error)
        router.push(`/dashboard/pravidla/sprava/verze/${r.data.verzeId}`)
      } else {
        const r = await upravVerzi(props.verzeId, meta, cesta)
        if (!r.ok) throw new Error(r.error)
        setStav('Uloženo.')
        setSoubor(null)
        router.refresh()
        return
      }
    } catch (err) {
      setChyba(err instanceof Error ? err.message : 'Uložení selhalo.')
    } finally {
      setPracuji(false)
    }
    setStav(null)
  }

  const zpetna = h.platnost_od && h.platnost_od < props.dnes

  return (
    <form className="space-y-4" onSubmit={odeslat}>
      <label className={popisek}>
        {props.rezim === 'nova' ? 'PDF dokumentu (PDF/A, max. 20 MB)' : 'Vyměnit PDF (nepovinné)'}
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="text-sm text-gray-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-teal-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-teal-700 dark:text-stone-300"
          onChange={(e) => setSoubor(e.target.files?.[0] ?? null)}
          required={props.rezim === 'nova'}
        />
      </label>

      {props.rezim === 'nova' && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200">
          {prvni ? (
            <p>
              Bude to verze <strong>1.0</strong> — první verze vždy vyžaduje potvrzení seznámení.
            </p>
          ) : (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={h.vyzaduje_potvrzeni}
                onChange={(e) => nastav('vyzaduje_potvrzeni', e.target.checked)}
              />
              <span>
                <strong>Vyžaduje nové potvrzení</strong> od zaměstnanců (obsahová změna).
                <br />
                Bude to verze <strong>{cislo}</strong>
                {h.vyzaduje_potvrzeni ? '' : ' — drobná oprava, dosavadní potvrzení zůstanou platná'}.
              </span>
            </label>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={popisek}>
          Platnost od
          <input
            className={vstup}
            type="date"
            required
            value={h.platnost_od}
            onChange={(e) => nastav('platnost_od', e.target.value)}
          />
        </label>
        <label className={popisek}>
          Č. j. (nepovinné)
          <input className={vstup} value={h.cj} onChange={(e) => nastav('cj', e.target.value)} maxLength={60} />
        </label>
        <label className={popisek}>
          Vlastní označení (nepovinné)
          <input
            className={vstup}
            placeholder="např. rev. B"
            value={h.oznaceni}
            onChange={(e) => nastav('oznaceni', e.target.value)}
            maxLength={60}
          />
        </label>
      </div>
      {zpetna && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Platnost od je v minulosti. Vnitřní předpis nesmí mít zpětnou účinnost a účinnosti nabývá nejdříve dnem
          vyhlášení (zákoník práce § 305 odst. 2–3). V pořádku je to jen u dokumentu, který byl vyhlášen už dříve
          (např. při prvotním nahrání).
        </p>
      )}

      <label className={popisek}>
        Schválil / projednáno (nepovinné)
        <input
          className={vstup}
          placeholder="např. školská rada 12. 10. 2026"
          value={h.schvalil}
          onChange={(e) => nastav('schvalil', e.target.value)}
          maxLength={200}
        />
      </label>

      <label className={popisek}>
        Popis změn (co se změnilo)
        <textarea
          className={vstup}
          rows={3}
          required
          value={h.popis_zmen}
          onChange={(e) => nastav('popis_zmen', e.target.value)}
          maxLength={4000}
        />
      </label>

      <fieldset className="space-y-1">
        <legend className="text-xs font-medium text-gray-600 dark:text-stone-400">Komu je určen</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700 dark:text-stone-300">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={h.cilove_role.length === 0}
              onChange={() => nastav('cilove_role', [])}
            />
            Všichni zaměstnanci
          </label>
          {ROLE_VOLBY.map((r) => (
            <label key={r.kod} className="flex items-center gap-1.5">
              <input type="checkbox" checked={h.cilove_role.includes(r.kod)} onChange={() => prepniRoli(r.kod)} />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={popisek}>
          Lhůta k potvrzení (dní)
          <input
            className={vstup}
            type="number"
            min={1}
            max={LHUTA_MAX_DNI}
            required
            value={h.lhuta_dni}
            onChange={(e) => nastav('lhuta_dni', e.target.value)}
          />
          <span className="font-normal text-gray-400">Nejvýš {LHUTA_MAX_DNI} dní od nahrání (ZP § 305).</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-stone-300">
          <input type="checkbox" checked={h.priorita} onChange={(e) => nastav('priorita', e.target.checked)} />
          Prioritní pro nováčky (do 3 dnů)
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-stone-300">
          <input type="checkbox" checked={h.zverejnit_web} onChange={(e) => nastav('zverejnit_web', e.target.checked)} />
          Zveřejnit na webu (PDF z QR uvidí kdokoli)
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" className={tlacitko} disabled={pracuji}>
          {pracuji ? 'Pracuji…' : props.rezim === 'nova' ? `Nahrát verzi ${cislo}` : 'Uložit změny'}
        </button>
        {stav && <span className="text-sm text-gray-500">{stav}</span>}
      </div>
      <Chyba text={chyba} />
    </form>
  )
}

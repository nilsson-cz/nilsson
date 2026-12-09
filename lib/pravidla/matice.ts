/**
 * lib/pravidla/matice.ts — přehled seznámení zaměstnanci × dokumenty (PRD D21).
 * Jeden zdroj pro stránku /dashboard/pravidla/sprava/prehled, CSV i PDF.
 * Data čte klientem přihlášeného ředitele (pravidla_stav s p_staff_id NULL).
 */

import 'server-only'
import type { Ja } from './auth'
import { formatVerze, porovnejVerze } from './cislovani'
import type { StavRadek } from './data'
import { ROLE_LABEL, datumCz, jeUuid } from './vstup'
import { dnesPraha } from '@/lib/role'

export type Filtr = { kategorie: string | null; role: string | null }

export type Bunka = {
  stav: string
  text: string
  lhuta_do: string | null
  /** F3: potvrzení proběhlo s kontrolními otázkami. */
  kviz?: boolean
}

export type Matice = {
  filtr: Filtr
  kategorie: { id: string; nazev: string }[]
  dokumenty: { id: string; nazev: string; kategorie: string; verze: string }[]
  radky: { staffId: string; jmeno: string; funkce: string; role: string[]; bunky: Bunka[] }[]
  souhrn: { tyka: number; potvrzeno: number; ceka: number; poLhute: number }
}

export const STAV_TEXT: Record<string, string> = {
  potvrzeno: 'potvrzeno',
  ceka: 'čeká',
  po_lhute: 'po lhůtě',
  netyka: 'netýká se',
}

export function parseFiltr(sp: Record<string, string | string[] | undefined>): Filtr {
  const jeden = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x) ?? null
  const k = jeden(sp.kategorie)
  const r = jeden(sp.role)
  return { kategorie: k && jeUuid(k) ? k : null, role: r && ROLE_LABEL[r] ? r : null }
}

export function filtrQuery(f: Filtr): string {
  const q = new URLSearchParams()
  if (f.kategorie) q.set('kategorie', f.kategorie)
  if (f.role) q.set('role', f.role)
  const s = q.toString()
  return s ? `?${s}` : ''
}

function textBunky(r: StavRadek | undefined): Bunka {
  if (!r) return { stav: 'netyka', text: '', lhuta_do: null }
  if (r.stav === 'potvrzeno') return { stav: r.stav, text: r.potvrzeno_at ? datumCz(r.potvrzeno_at.slice(0, 10)) : '', lhuta_do: null }
  if (r.stav === 'ceka' || r.stav === 'po_lhute')
    return { stav: r.stav, text: `${r.cyklus_od ? 'přeškolení ' : ''}do ${datumCz(r.lhuta_do)}`, lhuta_do: r.lhuta_do }
  return { stav: 'netyka', text: '', lhuta_do: null }
}

export async function sestavMatici(ja: Ja, filtr: Filtr): Promise<Matice> {
  const dnes = dnesPraha()
  const [kat, dok, ver, stav, lide, role] = await Promise.all([
    ja.supabase.from('pravidla_kategorie').select('id, nazev, poradi').order('poradi').order('nazev'),
    ja.supabase.from('pravidla_dokument').select('id, kategorie_id, nazev, zruseno_k').order('nazev'),
    ja.supabase.from('pravidla_verze').select('id, dokument_id, major, minor'),
    ja.supabase.rpc('pravidla_stav', {}),
    ja.supabase
      .from('staff')
      .select('id, first_name, last_name, role, employment_end, user_id')
      .not('user_id', 'is', null)
      .order('last_name')
      .order('first_name'),
    ja.supabase.from('staff_roles').select('staff_id, role, valid_from, valid_to').lte('valid_from', dnes),
  ])
  if (stav.error) throw new Error(stav.error.message)

  const kategorie = kat.data ?? []
  const poradiKat = new Map(kategorie.map((k, i) => [k.id, i]))
  const nazevKat = new Map(kategorie.map((k) => [k.id, k.nazev]))

  const nejnovejsi = new Map<string, { major: number; minor: number }>()
  for (const v of [...(ver.data ?? [])].sort(porovnejVerze)) if (!nejnovejsi.has(v.dokument_id)) nejnovejsi.set(v.dokument_id, v)

  const dokumenty = (dok.data ?? [])
    .filter((d) => (!d.zruseno_k || d.zruseno_k > dnes) && nejnovejsi.has(d.id))
    .filter((d) => !filtr.kategorie || d.kategorie_id === filtr.kategorie)
    .sort((a, b) => (poradiKat.get(a.kategorie_id) ?? 0) - (poradiKat.get(b.kategorie_id) ?? 0) || a.nazev.localeCompare(b.nazev, 'cs'))
    .map((d) => ({ id: d.id, nazev: d.nazev, kategorie: nazevKat.get(d.kategorie_id) ?? '', verze: formatVerze(nejnovejsi.get(d.id)!) }))

  const roleZam = new Map<string, Set<string>>()
  for (const s of lide.data ?? []) roleZam.set(s.id, new Set([s.role]))
  for (const r of role.data ?? []) if (!r.valid_to || r.valid_to >= dnes) roleZam.get(r.staff_id)?.add(r.role)

  const stavMap = new Map<string, StavRadek>()
  for (const r of (stav.data ?? []) as StavRadek[]) stavMap.set(`${r.staff_id}|${r.dokument_id}`, r)

  // F3: která potvrzení prošla kvízem (jen příznak, počet pokusů se neukazuje — O-F3-4).
  const potvrzeniIds = [...stavMap.values()].map((r) => r.potvrzeni_id).filter((x): x is string => !!x)
  const sKvizem = new Set<string>()
  for (let i = 0; i < potvrzeniIds.length; i += 200) {
    const { data } = await ja.supabase
      .from('pravidla_potvrzeni')
      .select('id')
      .in('id', potvrzeniIds.slice(i, i + 200))
      .not('kviz', 'is', null)
    for (const p of data ?? []) sKvizem.add(p.id)
  }

  const souhrn = { tyka: 0, potvrzeno: 0, ceka: 0, poLhute: 0 }
  const radky = (lide.data ?? [])
    .filter((s) => !s.employment_end || s.employment_end >= dnes)
    .filter((s) => !filtr.role || roleZam.get(s.id)?.has(filtr.role))
    .map((s) => {
      const r = [...(roleZam.get(s.id) ?? [])]
      const bunky = dokumenty.map((d) => {
        const st = stavMap.get(`${s.id}|${d.id}`)
        const b = textBunky(st)
        return st?.potvrzeni_id && sKvizem.has(st.potvrzeni_id) ? { ...b, kviz: true } : b
      })
      for (const b of bunky) {
        if (b.stav === 'netyka') continue
        souhrn.tyka++
        if (b.stav === 'potvrzeno') souhrn.potvrzeno++
        else if (b.stav === 'ceka') souhrn.ceka++
        else souhrn.poLhute++
      }
      return {
        staffId: s.id,
        jmeno: `${s.last_name} ${s.first_name}`,
        funkce: ROLE_LABEL[s.role] ?? s.role,
        role: r,
        bunky,
      }
    })

  return { filtr, kategorie: kategorie.map(({ id, nazev }) => ({ id, nazev })), dokumenty, radky, souhrn }
}

export function popisFiltru(m: Matice): string | null {
  const casti = [
    m.filtr.kategorie ? `kategorie ${m.kategorie.find((k) => k.id === m.filtr.kategorie)?.nazev ?? ''}` : null,
    m.filtr.role ? `role ${ROLE_LABEL[m.filtr.role]}` : null,
  ].filter(Boolean)
  return casti.length ? casti.join(', ') : null
}

export const csvBunka = (s: string) => (/[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

/** CSV pro Excel: středník, BOM, jeden řádek = zaměstnanec × dokument (dobře se filtruje). */
export function maticeCsv(m: Matice): string {
  const radky = [['zamestnanec', 'funkce', 'kategorie', 'dokument', 'verze', 'stav', 'potvrzeno', 'lhuta_do', 'kviz']]
  for (const r of m.radky) {
    m.dokumenty.forEach((d, i) => {
      const b = r.bunky[i]
      radky.push([
        r.jmeno,
        r.funkce,
        d.kategorie,
        d.nazev,
        d.verze,
        STAV_TEXT[b.stav] ?? b.stav,
        b.stav === 'potvrzeno' ? b.text : '',
        b.lhuta_do ?? '',
        b.kviz ? 'ano' : '',
      ])
    })
  }
  return '﻿' + radky.map((r) => r.map(csvBunka).join(';')).join('\r\n') + '\r\n'
}

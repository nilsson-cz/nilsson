/**
 * lib/pravidla/upozorneni.ts — kdo má dostat jaké upozornění (TRD F2 §3).
 *
 * Čistá funkce bez I/O: ze stavu seznámení (pravidla_stav), logu odeslaných
 * upozornění a dnešního data spočte zprávy. Jeden člověk = nejvýš jedna zpráva
 * za běh (všechny jeho položky se spojí). Odeslání a zápis logu řeší
 * upozorneni-odeslani.ts.
 */

import type { StavRadek } from './data'
import { datumCz } from './vstup'

export type TypUpozorneni = 'povinnost' | 'uvitani' | 'pred_lhutou' | 'po_lhute' | 'zruseno' | 'souhrn_reditel' | 'revize'

export const PRED_LHUTOU_DNI = 3
export const PO_LHUTE_MAX = 3
export const PO_LHUTE_ROZESTUP_DNI = 7
export const NOVACEK_DNI = 14
export const REVIZE_PRIPOMINKA_DNI = 30

export type LogRadek = { typ: string; staff_id: string; klic: string; odeslano_at: string }

export type VerzeInfo = {
  id: string
  dokument_id: string
  major: number
  minor: number
  platnost_od: string
  popis_zmen: string
  priorita: boolean
}

export type DokumentInfo = { id: string; nazev: string; datum_revize: string | null }

export type Clovek = { id: string; employmentStart: string | null; reditel: boolean }

export type PolozkaLogu = { typ: TypUpozorneni; klic: string; dokumentId: string | null; verzeId: string | null }

export type Upozorneni = {
  staffId: string
  /** Hlavní typ zprávy (pro předmět e-mailu a statistiku). */
  typ: TypUpozorneni
  text: string
  predmet: string
  polozky: PolozkaLogu[]
}

export type Vstup = {
  dnes: string
  baseUrl: string
  stav: StavRadek[]
  verze: VerzeInfo[]
  dokumenty: DokumentInfo[]
  lide: Clovek[]
  log: LogRadek[]
  /** Zúžení na jeden dokument (okamžité odeslání po nahrání verze). */
  jenDokument?: string
  /** Jen nové povinnosti (okamžité odeslání) — bez připomínek, souhrnů a revizí. */
  jenPovinnosti?: boolean
}

// ── pomocné ─────────────────────────────────────────────────────────────────

function den(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

export function rozdilDni(od: string, do_: string): number {
  return den(do_) - den(od)
}

/** Pondělí = 1 … neděle = 7. */
export function denTydne(iso: string): number {
  return ((((den(iso) + 3) % 7) + 7) % 7) + 1 // 1970-01-01 byl čtvrtek
}

/** ISO týden „2026-W50". */
export function isoTyden(iso: string): string {
  const d = den(iso)
  const ctvrtek = d - denTydne(iso) + 4
  const rok = new Date(ctvrtek * 86_400_000).getUTCFullYear()
  const tyden = Math.floor((ctvrtek - den(`${rok}-01-01`)) / 7) + 1
  return `${rok}-W${String(tyden).padStart(2, '0')}`
}

function zkratPopis(s: string, max = 200): string {
  const jeden = s.replace(/\s+/g, ' ').trim()
  return jeden.length <= max ? jeden : `${jeden.slice(0, max - 1)}…`
}

/** Klíč povinnosti: hlavní verze (id verze M.0) + cyklus přeškolení. */
export function klicPovinnosti(hlavniVerzeId: string, cyklusOd: string | null): string {
  return `${hlavniVerzeId}:${cyklusOd ?? '-'}`
}

// ── plánování ───────────────────────────────────────────────────────────────

type Polozka = {
  druh: 'nova' | 'pred_lhutou' | 'po_lhute'
  r: StavRadek
  nazev: string
  hlavni: VerzeInfo | undefined
  posledni: VerzeInfo | undefined
  klic: string
}

export function naplanuj(v: Vstup): Upozorneni[] {
  const dokPodleId = new Map(v.dokumenty.map((d) => [d.id, d]))
  const verzePodleId = new Map(v.verze.map((x) => [x.id, x]))
  const hlavniVerze = new Map<string, VerzeInfo>() // `${dok}:${major}` → M.0
  for (const x of v.verze) if (x.minor === 0) hlavniVerze.set(`${x.dokument_id}:${x.major}`, x)
  const lidePodleId = new Map(v.lide.map((c) => [c.id, c]))

  const logKlice = new Set(v.log.map((l) => `${l.typ}|${l.staff_id}|${l.klic}`))
  const ma = (typ: string, staffId: string, klic: string) => logKlice.has(`${typ}|${staffId}|${klic}`)
  const uvitan = new Set(v.log.filter((l) => l.typ === 'uvitani').map((l) => l.staff_id))
  const poLhute = new Map<string, { n: number; posledni: string }>() // staff|klic → počet a poslední
  for (const l of v.log) {
    if (l.typ !== 'po_lhute') continue
    const zaklad = l.klic.replace(/:\d+$/, '')
    const k = `${l.staff_id}|${zaklad}`
    const s = poLhute.get(k) ?? { n: 0, posledni: '' }
    s.n++
    if (l.odeslano_at > s.posledni) s.posledni = l.odeslano_at
    poLhute.set(k, s)
  }

  // 1) položky zaměstnanců
  const podleLidi = new Map<string, Polozka[]>()
  for (const r of v.stav) {
    if (r.stav !== 'ceka' && r.stav !== 'po_lhute') continue
    if (v.jenDokument && r.dokument_id !== v.jenDokument) continue
    const d = dokPodleId.get(r.dokument_id)
    if (!d || !lidePodleId.has(r.staff_id)) continue
    const hlavni = hlavniVerze.get(`${r.dokument_id}:${r.major}`)
    if (!hlavni) continue
    const klic = klicPovinnosti(hlavni.id, r.cyklus_od)
    const zaklad = { r, nazev: d.nazev, hlavni, posledni: verzePodleId.get(r.verze_id), klic }

    let polozka: Polozka | null = null
    if (!ma('povinnost', r.staff_id, klic) && !ma('uvitani', r.staff_id, klic)) {
      polozka = { druh: 'nova', ...zaklad }
    } else if (!v.jenPovinnosti && r.stav === 'ceka' && r.lhuta_do) {
      if (rozdilDni(v.dnes, r.lhuta_do) <= PRED_LHUTOU_DNI && !ma('pred_lhutou', r.staff_id, klic))
        polozka = { druh: 'pred_lhutou', ...zaklad }
    } else if (!v.jenPovinnosti && r.stav === 'po_lhute') {
      const s = poLhute.get(`${r.staff_id}|${klic}`) ?? { n: 0, posledni: '' }
      if (s.n < PO_LHUTE_MAX && (s.n === 0 || rozdilDni(s.posledni.slice(0, 10), v.dnes) >= PO_LHUTE_ROZESTUP_DNI))
        polozka = { druh: 'po_lhute', ...zaklad, klic: `${klic}:${s.n + 1}` }
    }
    if (polozka) podleLidi.set(r.staff_id, [...(podleLidi.get(r.staff_id) ?? []), polozka])
  }

  // 2) ředitel: pondělní souhrn po lhůtě + revize
  const reditele = v.lide.filter((c) => c.reditel)
  const reditelskeCasti = new Map<string, { text: string; polozky: PolozkaLogu[]; typ: TypUpozorneni }[]>()
  if (!v.jenPovinnosti && !v.jenDokument) {
    const tyden = isoTyden(v.dnes)
    if (denTydne(v.dnes) === 1) {
      const pocty = new Map<string, { nazev: string; verze: string; n: number }>()
      for (const r of v.stav) {
        if (r.stav !== 'po_lhute' || !lidePodleId.has(r.staff_id)) continue
        const d = dokPodleId.get(r.dokument_id)
        if (!d) continue
        const p = pocty.get(r.dokument_id) ?? { nazev: d.nazev, verze: `${r.major}.${r.minor}`, n: 0 }
        p.n++
        pocty.set(r.dokument_id, p)
      }
      if (pocty.size) {
        const radky = [...pocty.values()]
          .sort((a, b) => b.n - a.n || a.nazev.localeCompare(b.nazev, 'cs'))
          .map((p) => `• ${p.nazev} ${p.verze}: ${p.n} ${p.n === 1 ? 'člověk' : p.n < 5 ? 'lidé' : 'lidí'}`)
        const text = `📋 **Seznámení po lhůtě** (týden ${tyden.slice(-2)})\n${radky.join('\n')}\n→ ${v.baseUrl}/dashboard/pravidla/sprava/prehled`
        for (const c of reditele)
          if (!ma('souhrn_reditel', c.id, tyden))
            pridej(reditelskeCasti, c.id, { text, typ: 'souhrn_reditel', polozky: [{ typ: 'souhrn_reditel', klic: tyden, dokumentId: null, verzeId: null }] })
      }
    }

    for (const d of v.dokumenty) {
      if (!d.datum_revize || d.datum_revize > v.dnes) continue
      const klic1 = `${d.id}:${d.datum_revize}`
      const klic2 = `${klic1}:2`
      for (const c of reditele) {
        const prvni = v.log.find((l) => l.typ === 'revize' && l.staff_id === c.id && l.klic === klic1)
        let klic: string | null = null
        if (!prvni) klic = klic1
        else if (rozdilDni(prvni.odeslano_at.slice(0, 10), v.dnes) >= REVIZE_PRIPOMINKA_DNI && !ma('revize', c.id, klic2)) klic = klic2
        if (!klic) continue
        const text = `🗓️ **Termín revize:** ${d.nazev} (${datumCz(d.datum_revize)}${klic === klic2 ? ', připomínka' : ''}). Projděte ho a nahrajte novou verzi, nebo klikněte „Revidováno beze změny“.\n→ ${v.baseUrl}/dashboard/pravidla/sprava/${d.id}`
        pridej(reditelskeCasti, c.id, { text, typ: 'revize', polozky: [{ typ: 'revize', klic, dokumentId: d.id, verzeId: null }] })
      }
    }
  }

  // 3) sestavení zpráv
  const vysledek: Upozorneni[] = []
  const vsichni = new Set([...podleLidi.keys(), ...reditelskeCasti.keys()])
  for (const staffId of vsichni) {
    const polozky = (podleLidi.get(staffId) ?? []).sort(
      (a, b) =>
        Number(b.posledni?.priorita ?? false) - Number(a.posledni?.priorita ?? false) ||
        (a.r.lhuta_do ?? '').localeCompare(b.r.lhuta_do ?? '') ||
        a.nazev.localeCompare(b.nazev, 'cs'),
    )
    const clovek = lidePodleId.get(staffId)
    const nove = polozky.filter((p) => p.druh === 'nova')
    const novacek =
      nove.length > 0 &&
      !uvitan.has(staffId) &&
      !!clovek?.employmentStart &&
      rozdilDni(clovek.employmentStart, v.dnes) <= NOVACEK_DNI &&
      rozdilDni(clovek.employmentStart, v.dnes) >= 0
    const casti: string[] = []
    const log: PolozkaLogu[] = []
    let typ: TypUpozorneni | null = null

    if (nove.length) {
      typ = novacek ? 'uvitani' : 'povinnost'
      casti.push(
        (novacek
          ? `👋 **Vítej v Nilssonu!** Přečti si prosím tyto dokumenty školy a potvrď seznámení:`
          : `📘 **Pravidla a postupy — k potvrzení:**`) +
          '\n' +
          nove.map(radekNove).join('\n'),
      )
      for (const p of nove) log.push({ typ, klic: p.klic, dokumentId: p.r.dokument_id, verzeId: p.hlavni?.id ?? null })
    }
    const blizi = polozky.filter((p) => p.druh === 'pred_lhutou')
    if (blizi.length) {
      typ ??= 'pred_lhutou'
      casti.push(`⏳ **Blíží se lhůta k seznámení:**\n` + blizi.map((p) => `• ${p.nazev} — do ${datumCz(p.r.lhuta_do)}`).join('\n'))
      for (const p of blizi) log.push({ typ: 'pred_lhutou', klic: p.klic, dokumentId: p.r.dokument_id, verzeId: p.hlavni?.id ?? null })
    }
    const pozde = polozky.filter((p) => p.druh === 'po_lhute')
    if (pozde.length) {
      typ ??= 'po_lhute'
      casti.push(`⏰ **Lhůta k seznámení uplynula:**\n` + pozde.map((p) => `• ${p.nazev} — lhůta byla ${datumCz(p.r.lhuta_do)}`).join('\n'))
      for (const p of pozde) log.push({ typ: 'po_lhute', klic: p.klic, dokumentId: p.r.dokument_id, verzeId: p.hlavni?.id ?? null })
    }
    if (polozky.length) casti.push(`→ ${v.baseUrl}/dashboard/pravidla`)

    for (const c of reditelskeCasti.get(staffId) ?? []) {
      typ ??= c.typ
      casti.push(c.text)
      log.push(...c.polozky)
    }
    if (!typ || !log.length) continue
    vysledek.push({ staffId, typ, text: casti.join('\n\n'), predmet: PREDMET[typ], polozky: log })
  }
  return vysledek
}

function pridej<T>(m: Map<string, T[]>, k: string, x: T) {
  m.set(k, [...(m.get(k) ?? []), x])
}

function radekNove(p: Polozka): string {
  const lhuta = p.r.lhuta_do ? ` — potvrďte do ${datumCz(p.r.lhuta_do)}` : ''
  const prio = p.posledni?.priorita ? ' ❗' : ''
  if (p.r.cyklus_od) return `• ${p.nazev}${prio} — přeškolení (výročí ${datumCz(p.r.cyklus_od)})${lhuta}`
  const platnost = p.posledni ? ` (platí od ${datumCz(p.posledni.platnost_od)})` : ''
  const popis = p.hlavni?.popis_zmen ? `\n   Co se změnilo: ${zkratPopis(p.hlavni.popis_zmen)}` : ''
  return `• ${p.nazev} ${p.r.major}.${p.r.minor}${platnost}${prio}${lhuta}${popis}`
}

export const PREDMET: Record<TypUpozorneni, string> = {
  povinnost: 'Nilsson – nový dokument k seznámení',
  uvitani: 'Nilsson – vítej, dokumenty k seznámení',
  pred_lhutou: 'Nilsson – blíží se lhůta k seznámení',
  po_lhute: 'Nilsson – lhůta k seznámení uplynula',
  zruseno: 'Nilsson – zrušený dokument',
  souhrn_reditel: 'Nilsson – seznámení po lhůtě',
  revize: 'Nilsson – termín revize dokumentu',
}

/** Zrušení dokumentu (D25): informace všem, koho se týkal. */
export function zpravaZruseni(nazev: string, zrusenoK: string, poznamka: string | null): string {
  return `🗑️ **Zrušený dokument:** ${nazev} se ruší k ${datumCz(zrusenoK)}. Už se jím neřiďte.${poznamka ? `\n${zkratPopis(poznamka, 300)}` : ''}`
}

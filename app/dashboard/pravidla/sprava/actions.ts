'use server'

// app/dashboard/pravidla/sprava/actions.ts
// Ředitelská správa Pravidel a postupů (PRD 2026-12-07, TRD §4.2).
// Zápis do tabulek jde běžným klientem (RLS: is_director), Storage service rolí.

import { cyklusOd } from '@/lib/pravidla/cyklus'
import { createHash, randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { generateKod } from '@/lib/overeni-kod'
import { reditel } from '@/lib/pravidla/auth'
import { detiRodicu } from '@/lib/pravidla/rodice'
import { dalsiCislo } from '@/lib/pravidla/cislovani'
import { kodObsazen } from '@/lib/pravidla/overeni'
import { pripomenoutNepotvrzenym, upozornitIhned, upozornitZruseni } from '@/lib/pravidla/upozorneni-odeslani'
import { NeplatnePdfError, overPdf } from '@/lib/pravidla/razitko'
import {
  MAX_PDF_B,
  VEREJNA_ADRESA,
  ensureRazitkovana,
  jeCestaOriginalu,
  novaCestaOriginalu,
  pripravUpload,
  smaz,
  stahni,
} from '@/lib/pravidla/storage'
import { jeDatum, jeUuid, parseDokumentMeta, parseVerzeMeta, plusMesice } from '@/lib/pravidla/vstup'
import { validujSadu, type Otazka } from '@/lib/pravidla/kviz'
import { KVIZ_AI_MAX_STRAN, KvizAiChyba, navrhniOtazky } from '@/lib/pravidla/kviz-ai'
import { dnesPraha } from '@/lib/role'

type Vysledek<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string }

const SPRAVA = '/dashboard/pravidla/sprava'
const NENI_REDITEL = { ok: false as const, error: 'Tuto akci může provést jen ředitel.' }

function obnov(dokumentId?: string, verzeId?: string) {
  revalidatePath(SPRAVA)
  if (dokumentId) revalidatePath(`${SPRAVA}/${dokumentId}`)
  if (verzeId) revalidatePath(`${SPRAVA}/verze/${verzeId}`)
}


// ── Kategorie ────────────────────────────────────────────────────────────────

export async function ulozKategorii(id: string | null, nazev: string, poradi: number): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const n = nazev.trim().slice(0, 100)
  if (!n) return { ok: false, error: 'Vyplňte název kategorie.' }
  const p = Number.isInteger(poradi) ? poradi : 0
  const { error } = id
    ? await ja.supabase.from('pravidla_kategorie').update({ nazev: n, poradi: p }).eq('id', id)
    : await ja.supabase.from('pravidla_kategorie').insert({ nazev: n, poradi: p })
  if (error) return { ok: false, error: error.code === '23505' ? 'Kategorie s tímto názvem už existuje.' : error.message }
  obnov()
  return { ok: true }
}

export async function smazKategorii(id: string): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const { error } = await ja.supabase.from('pravidla_kategorie').delete().eq('id', id)
  if (error) return { ok: false, error: error.code === '23503' ? 'Kategorie obsahuje dokumenty, nejdřív je přesuňte.' : error.message }
  obnov()
  return { ok: true }
}

// ── Dokumenty ────────────────────────────────────────────────────────────────

export async function ulozDokument(id: string | null, raw: Record<string, unknown>): Promise<Vysledek<{ id: string }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const p = parseDokumentMeta(raw)
  if (!p.ok) return p
  if (id) {
    const { error } = await ja.supabase.from('pravidla_dokument').update(p.data).eq('id', id)
    if (error) return { ok: false, error: error.message }
    obnov(id)
    return { ok: true, data: { id } }
  }
  const { data, error } = await ja.supabase
    .from('pravidla_dokument')
    .insert({ ...p.data, created_by: ja.staffId })
    .select('id')
    .single()
  if (error || !data) return { ok: false, error: error?.message ?? 'Uložení selhalo.' }
  obnov(data.id)
  return { ok: true, data: { id: data.id } }
}

export async function zrusDokument(id: string, k: string, poznamka: string): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeDatum(k)) return { ok: false, error: 'Zadejte datum zrušení.' }
  // Koho se dokument týkal — zjistit PŘED zrušením (pak ho pravidla_stav nevidí). D25.
  const [{ data: dok }, { data: stav }] = await Promise.all([
    ja.supabase.from('pravidla_dokument').select('nazev, zruseno_k').eq('id', id).maybeSingle(),
    ja.supabase.rpc('pravidla_stav', {}),
  ])
  const dotceni = [...new Set((stav ?? []).filter((r) => r.dokument_id === id && r.stav !== 'netyka').map((r) => r.staff_id))]
  const pozn = poznamka.trim().slice(0, 1000) || null
  const { error } = await ja.supabase.from('pravidla_dokument').update({ zruseno_k: k, zruseno_poznamka: pozn }).eq('id', id)
  if (error) return { ok: false, error: error.message }
  obnov(id)
  if (dok && dotceni.length)
    after(() => upozornitZruseni({ dokumentId: id, nazev: dok.nazev, zrusenoK: k, poznamka: pozn, staffIds: dotceni }))
  return { ok: true }
}

export async function obnovDokument(id: string): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const { error } = await ja.supabase.from('pravidla_dokument').update({ zruseno_k: null, zruseno_poznamka: null }).eq('id', id)
  if (error) return { ok: false, error: error.message }
  obnov(id)
  return { ok: true }
}

/** D19: revize bez změny posune termín o rok od dneška. */
export async function revidovanoBezZmeny(id: string): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const { error } = await ja.supabase
    .from('pravidla_dokument')
    .update({ datum_revize: plusMesice(dnesPraha(), 12) })
    .eq('id', id)
  if (error) return { ok: false, error: error.message }
  obnov(id)
  return { ok: true }
}

// ── Verze ────────────────────────────────────────────────────────────────────

/** Krok 1 nahrání: signed upload URL (PDF jde z prohlížeče přímo do Storage). */
export async function pripravNahrani(dokumentId: string): Promise<Vysledek<{ path: string; token: string }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(dokumentId)) return { ok: false, error: 'Neplatný dokument.' }
  try {
    const data = await pripravUpload(createSupabaseAdmin(), novaCestaOriginalu(dokumentId))
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Příprava nahrání selhala.' }
  }
}

type Soubor = { storage_path: string; sha256: string; velikost_b: number; pocet_stran: number }

/** Ověří nahraný originál (velikost, PDF, šifrování) a spočte otisk. */
async function overNahrany(dokumentId: string, cesta: string): Promise<Vysledek<Soubor>> {
  if (!jeCestaOriginalu(dokumentId, cesta)) return { ok: false, error: 'Neplatná cesta souboru.' }
  const admin = createSupabaseAdmin()
  let bytes: Uint8Array
  try {
    bytes = await stahni(admin, cesta)
  } catch {
    return { ok: false, error: 'Nahraný soubor nebyl nalezen, zkuste to znovu.' }
  }
  if (bytes.byteLength > MAX_PDF_B) {
    await smaz(admin, [cesta])
    return { ok: false, error: 'PDF je větší než 20 MB.' }
  }
  try {
    const { pocetStran } = await overPdf(bytes)
    return {
      ok: true,
      data: {
        storage_path: cesta,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        velikost_b: bytes.byteLength,
        pocet_stran: pocetStran,
      },
    }
  } catch (e) {
    await smaz(admin, [cesta])
    return { ok: false, error: e instanceof NeplatnePdfError ? e.message : 'PDF se nepodařilo zpracovat.' }
  }
}

async function novyKod(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const kod = generateKod((n) => randomBytes(n))
    if (!(await kodObsazen(kod))) return kod
  }
  throw new Error('Nepodařilo se vygenerovat unikátní ověřovací kód.')
}

/** Krok 2 nahrání: založí verzi nad nahraným originálem. */
export async function ulozVerzi(
  dokumentId: string,
  cesta: string,
  raw: Record<string, unknown>,
): Promise<Vysledek<{ verzeId: string; verze: string }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(dokumentId)) return { ok: false, error: 'Neplatný dokument.' }
  const meta = parseVerzeMeta(raw)
  if (!meta.ok) return meta

  const { data: dok } = await ja.supabase.from('pravidla_dokument').select('id, zruseno_k').eq('id', dokumentId).maybeSingle()
  if (!dok) return { ok: false, error: 'Dokument neexistuje.' }
  if (dok.zruseno_k) return { ok: false, error: 'Dokument je zrušený, nejdřív ho obnovte.' }

  const soubor = await overNahrany(dokumentId, cesta)
  if (!soubor.ok) return soubor

  const admin = createSupabaseAdmin()
  for (let pokus = 0; pokus < 3; pokus++) {
    const { data: posl } = await ja.supabase
      .from('pravidla_verze')
      .select('major, minor')
      .eq('dokument_id', dokumentId)
      .order('major', { ascending: false })
      .order('minor', { ascending: false })
      .limit(1)
      .maybeSingle()
    // První verze dokumentu vždy vyžaduje potvrzení (1.0).
    const vyzaduje = posl ? meta.data.vyzaduje_potvrzeni : true
    const cislo = dalsiCislo(posl ?? null, vyzaduje)

    const { data: verze, error } = await ja.supabase
      .from('pravidla_verze')
      .insert({
        ...meta.data,
        ...soubor.data,
        ...cislo,
        vyzaduje_potvrzeni: vyzaduje,
        dokument_id: dokumentId,
        kod: await novyKod(),
        nahral_staff_id: ja.staffId,
      })
      .select('id, major, minor, platnost_od, kod, storage_path, razitko_path')
      .single()

    if (error?.code === '23505') continue // souběh: číslo nebo kód obsazen → znovu
    if (error || !verze) {
      await smaz(admin, [cesta])
      return { ok: false, error: error?.message ?? 'Uložení verze selhalo.' }
    }

    // D19: nová verze posune revizi na rok od účinnosti.
    await ja.supabase
      .from('pravidla_dokument')
      .update({ datum_revize: plusMesice(verze.platnost_od, 12) })
      .eq('id', dokumentId)

    try {
      await ensureRazitkovana(admin, verze, VEREJNA_ADRESA)
    } catch (e) {
      // Kopie s QR se vyrobí líně při prvním stažení.
      console.error('[pravidla] razítkování po nahrání:', e)
    }
    obnov(dokumentId, verze.id)
    // Nová hlavní verze → DM dotčeným hned (F2 §4.3); drobná oprava nic neposílá.
    if (verze.minor === 0) after(() => upozornitIhned(dokumentId))
    return { ok: true, data: { verzeId: verze.id, verze: `${verze.major}.${verze.minor}` } }
  }
  await smaz(admin, [cesta])
  return { ok: false, error: 'Verzi se nepodařilo očíslovat (souběh), zkuste to znovu.' }
}

async function nactiNezamcenou(ja: NonNullable<Awaited<ReturnType<typeof reditel>>>, verzeId: string) {
  const { data } = await ja.supabase
    .from('pravidla_verze')
    .select('id, dokument_id, zamceno_at, storage_path, razitko_path')
    .eq('id', verzeId)
    .maybeSingle()
  if (!data) return { ok: false as const, error: 'Verze neexistuje.' }
  if (data.zamceno_at) return { ok: false as const, error: 'Verze je zamčená (už ji někdo potvrdil). Oprava = nová verze.' }
  return { ok: true as const, data }
}

/** Úprava nezamčené verze (D6); `novaCesta` = vyměněné PDF. Číslo verze se nemění. */
export async function upravVerzi(verzeId: string, raw: Record<string, unknown>, novaCesta: string | null): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const v = await nactiNezamcenou(ja, verzeId)
  if (!v.ok) return v
  const meta = parseVerzeMeta(raw)
  if (!meta.ok) return meta
  // Číslo verze (a tím i „vyžaduje potvrzení") se úpravou nemění.
  const zmeny: Partial<typeof meta.data> = { ...meta.data }
  delete zmeny.vyzaduje_potvrzeni

  let soubor: Soubor | null = null
  if (novaCesta) {
    const s = await overNahrany(v.data.dokument_id, novaCesta)
    if (!s.ok) return s
    soubor = s.data
  }

  const { error } = await ja.supabase
    .from('pravidla_verze')
    .update({ ...zmeny, ...(soubor ?? {}) })
    .eq('id', verzeId)
  const admin = createSupabaseAdmin()
  if (error) {
    if (soubor) await smaz(admin, [soubor.storage_path])
    return { ok: false, error: error.message }
  }
  // Stará kopie s QR už neplatí (trigger vynuloval razitko_path při změně obsahu).
  await smaz(admin, [soubor ? v.data.storage_path : null, v.data.razitko_path])
  await ja.supabase.from('pravidla_verze').update({ razitko_path: null }).eq('id', verzeId)
  obnov(v.data.dokument_id, verzeId)
  return { ok: true }
}

export async function smazVerzi(verzeId: string): Promise<Vysledek<{ dokumentId: string }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const v = await nactiNezamcenou(ja, verzeId)
  if (!v.ok) return v
  const { error } = await ja.supabase.from('pravidla_verze').delete().eq('id', verzeId)
  if (error) return { ok: false, error: error.message }
  await smaz(createSupabaseAdmin(), [v.data.storage_path, v.data.razitko_path])
  obnov(v.data.dokument_id)
  return { ok: true, data: { dokumentId: v.data.dokument_id } }
}

/** Zveřejnění na webu jde přepnout i u zamčené verze (nemění obsah). */
export async function prepniZverejneni(verzeId: string, zverejnit: boolean): Promise<Vysledek> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  const { data, error } = await ja.supabase
    .from('pravidla_verze')
    .update({ zverejnit_web: zverejnit })
    .eq('id', verzeId)
    .select('dokument_id')
    .maybeSingle()
  if (error || !data) return { ok: false, error: error?.message ?? 'Verze neexistuje.' }
  obnov(data.dokument_id, verzeId)
  return { ok: true }
}

// ── Papírové potvrzení (PRD D14, O4, O6) ─────────────────────────────────────

export type PapiroveVstup = {
  staffIds: string[]
  /** Osoba bez záznamu v Nilssonu (externista) — místo staffIds. */
  jmeno?: string
  funkce?: string
  datum: string
  poznamka?: string
}

/** Hromadný zápis papírových potvrzení jedním datem; duplicity přeskočí. */
export async function zapisPapirove(verzeId: string, vstup: PapiroveVstup): Promise<Vysledek<{ zapsano: number; preskoceno: number }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }
  if (!jeDatum(vstup.datum)) return { ok: false, error: 'Zadejte datum seznámení.' }
  if (vstup.datum > dnesPraha()) return { ok: false, error: 'Datum seznámení nemůže být v budoucnosti.' }
  const jmeno = vstup.jmeno?.trim().slice(0, 200) ?? ''
  const ids = [...new Set(vstup.staffIds)].filter(jeUuid)
  if (!ids.length && !jmeno) return { ok: false, error: 'Vyberte zaměstnance nebo vyplňte jméno.' }

  const { data: v } = await ja.supabase.from('pravidla_verze').select('id, dokument_id, major').eq('id', verzeId).maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }

  // Cyklus přeškolení podle data z listiny (D18): papír z doby před výročím
  // patří do dřívějšího cyklu a aktuální povinnost nesplní.
  const [{ data: hlavni }, { data: dok }] = await Promise.all([
    ja.supabase.from('pravidla_verze').select('platnost_od').eq('dokument_id', v.dokument_id).eq('major', v.major).eq('minor', 0).maybeSingle(),
    ja.supabase.from('pravidla_dokument').select('interval_preskoleni_mesice').eq('id', v.dokument_id).maybeSingle(),
  ])
  const cyklus_od = cyklusOd(hlavni?.platnost_od ?? null, dok?.interval_preskoleni_mesice ?? null, vstup.datum)

  // Poledne v Praze — u papírového potvrzení se zobrazuje jen datum.
  const potvrzeno_at = new Date(`${vstup.datum}T11:00:00Z`).toISOString()
  const spolecne = {
    verze_id: v.id,
    zpusob: 'papirove',
    potvrzeno_at,
    zapsal_staff_id: ja.staffId,
    poznamka: vstup.poznamka?.trim().slice(0, 1000) || null,
    cyklus_od,
  }
  const admin = createSupabaseAdmin()
  let zapsano = 0
  let preskoceno = 0
  const radky: { staff_id: string | null; jmeno_rucne: string | null; funkce_rucne: string | null }[] = ids.length
    ? ids.map((staff_id) => ({ staff_id, jmeno_rucne: null, funkce_rucne: null }))
    : [{ staff_id: null, jmeno_rucne: jmeno, funkce_rucne: vstup.funkce?.trim().slice(0, 100) || null }]
  for (const r of radky) {
    const { error } = await admin.from('pravidla_potvrzeni').insert({ ...spolecne, ...r })
    if (!error) zapsano++
    else if (error.code === '23505') preskoceno++
    else return { ok: false, error: `Zápis selhal po ${zapsano} záznamech: ${error.message}` }
  }
  obnov(v.dokument_id, v.id)
  revalidatePath('/dashboard/pravidla/sprava/prehled')
  return { ok: true, data: { zapsano, preskoceno } }
}

export type PapiroveRodiceVstup = { guardianIds: string[]; jmeno?: string; datum: string; poznamka?: string }

/**
 * R-2: papírové potvrzení zákonných zástupců (podepsaná listina) — vybraní
 * rodiče, nebo jedna osoba mimo Nilsson. Ukládá snímek dětí (O-R-2).
 */
export async function zapisPapiroveRodic(
  verzeId: string,
  vstup: PapiroveRodiceVstup,
): Promise<Vysledek<{ zapsano: number; preskoceno: number }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }
  if (!jeDatum(vstup.datum)) return { ok: false, error: 'Zadejte datum seznámení.' }
  if (vstup.datum > dnesPraha()) return { ok: false, error: 'Datum seznámení nemůže být v budoucnosti.' }
  const jmeno = vstup.jmeno?.trim().slice(0, 200) ?? ''
  const ids = [...new Set(vstup.guardianIds)].filter(jeUuid)
  if (!ids.length && !jmeno) return { ok: false, error: 'Vyberte zákonné zástupce nebo vyplňte jméno.' }

  const { data: v } = await ja.supabase.from('pravidla_verze').select('id, dokument_id').eq('id', verzeId).maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }
  const { data: d } = await ja.supabase.from('pravidla_dokument').select('pro_rodice').eq('id', v.dokument_id).maybeSingle()
  if (!d?.pro_rodice) return { ok: false, error: 'Dokument není určen rodičům.' }

  const admin = createSupabaseAdmin()
  const deti = ids.length ? await detiRodicu(admin, ids) : new Map()
  const spolecne = {
    verze_id: v.id,
    zpusob: 'papirove',
    potvrzeno_at: new Date(`${vstup.datum}T11:00:00Z`).toISOString(),
    zapsal_staff_id: ja.staffId,
    poznamka: vstup.poznamka?.trim().slice(0, 1000) || null,
  }
  const radky = ids.length
    ? ids.map((guardian_id) => ({ guardian_id, jmeno_rucne: null, deti: deti.get(guardian_id) ?? [] }))
    : [{ guardian_id: null, jmeno_rucne: jmeno, deti: null }]
  let zapsano = 0
  let preskoceno = 0
  for (const r of radky) {
    const { error } = await admin.from('pravidla_potvrzeni_zz').insert({ ...spolecne, ...r })
    if (!error) zapsano++
    else if (error.code === '23505') preskoceno++
    else return { ok: false, error: `Zápis selhal po ${zapsano} záznamech: ${error.message}` }
  }
  obnov(v.dokument_id, v.id)
  revalidatePath('/portal', 'layout')
  return { ok: true, data: { zapsano, preskoceno } }
}

/** F2: ruční připomínka nepotvrzeným (z detailu verze), max 1× denně na člověka. */
export async function pripomenout(dokumentId: string): Promise<Vysledek<{ zprav: number; zadny: number }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(dokumentId)) return { ok: false, error: 'Neplatný dokument.' }
  try {
    const v = await pripomenoutNepotvrzenym(dokumentId)
    revalidatePath('/dashboard/pravidla/sprava', 'layout')
    return { ok: true, data: { zprav: v.zprav, zadny: v.zadny } }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Připomínku se nepodařilo poslat.' }
  }
}

/**
 * F3: uloží sadu kontrolních otázek hlavní verze (nahradí předchozí). Prázdná
 * sada = kvíz vypnout. Kdo už potvrdil, má v potvrzení snímek, změna platí
 * pro další potvrzení (TRD F3 §2).
 */
export async function ulozOtazky(verzeId: string, otazky: unknown): Promise<Vysledek<{ pocet: number }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }
  const sada = validujSadu(otazky)
  if (!sada.ok) return { ok: false, error: sada.chyby.join(' ') }

  const { data: v } = await ja.supabase.from('pravidla_verze').select('id, dokument_id, minor').eq('id', verzeId).maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }
  if (v.minor !== 0) return { ok: false, error: 'Kontrolní otázky patří k hlavní verzi (X.0).' }

  const { data: pocet, error } = await ja.supabase.rpc('pravidla_uloz_otazky', {
    p_verze_id: verzeId,
    p_otazky: sada.otazky.map((o) => ({ ...o, zdroj: o.zdroj ?? 'rucne' })),
  })
  if (error) return { ok: false, error: error.message }
  obnov(v.dokument_id, verzeId)
  revalidatePath('/dashboard/pravidla', 'layout')
  return { ok: true, data: { pocet: pocet ?? 0 } }
}

/** O-F3-5: pojistka proti nechtěnému opakování (náklady), počítá se za posledních 24 h. */
const KVIZ_AI_LIMIT = 10

/**
 * F3/K3: návrh kontrolních otázek z originálního PDF hlavní verze přes Claude.
 * Nic neukládá — editor si návrh předvyplní a ředitel ho projde a uloží sám.
 */
export async function navrhnoutOtazkyAI(verzeId: string): Promise<Vysledek<{ otazky: Otazka[] }>> {
  const ja = await reditel()
  if (!ja) return NENI_REDITEL
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'Návrh AI není nastavený (chybí klíč API).' }

  const { data: v } = await ja.supabase
    .from('pravidla_verze')
    .select('id, dokument_id, major, minor, popis_zmen, storage_path, pocet_stran')
    .eq('id', verzeId)
    .maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }
  if (v.minor !== 0) return { ok: false, error: 'Kontrolní otázky patří k hlavní verzi (X.0).' }
  if (v.pocet_stran > KVIZ_AI_MAX_STRAN)
    return { ok: false, error: `Dokument má víc než ${KVIZ_AI_MAX_STRAN} stran, návrh AI ho nezpracuje. Napište otázky ručně.` }

  const admin = createSupabaseAdmin()
  const od = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const { count } = await admin.from('pravidla_kviz_ai_log').select('id', { count: 'exact', head: true }).gte('at', od)
  if ((count ?? 0) >= KVIZ_AI_LIMIT)
    return { ok: false, error: `Limit ${KVIZ_AI_LIMIT} návrhů AI za 24 hodin je vyčerpaný. Zkuste to zítra, nebo napište otázky ručně.` }

  const { data: d } = await ja.supabase.from('pravidla_dokument').select('nazev, kategorie_id').eq('id', v.dokument_id).maybeSingle()
  const { data: k } = d
    ? await ja.supabase.from('pravidla_kategorie').select('nazev').eq('id', d.kategorie_id).maybeSingle()
    : { data: null }

  const zapis = (vysledek: 'ok' | 'chyba') =>
    admin.from('pravidla_kviz_ai_log').insert({ verze_id: verzeId, staff_id: ja.staffId, vysledek })
  try {
    const otazky = await navrhniOtazky({
      pdf: await stahni(admin, v.storage_path),
      nazev: d?.nazev ?? 'Dokument',
      kategorie: k?.nazev ?? '',
      verze: `${v.major}.${v.minor}`,
      popisZmen: v.popis_zmen ?? '',
    })
    await zapis('ok')
    return { ok: true, data: { otazky } }
  } catch (e) {
    await zapis('chyba')
    if (e instanceof KvizAiChyba) return { ok: false, error: e.message }
    console.error('[pravidla] návrh AI selhal', e)
    return { ok: false, error: 'Návrh AI se nepodařil, zkuste to znovu nebo napište otázky ručně.' }
  }
}

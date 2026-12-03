'use server'

// app/dashboard/duvera/actions.ts
// Akce čtenáře schránky důvěry (TRD §7.3, F1-c). Každá akce:
//   1) opětovné ověření (cookie, prodlouží platnost),
//   2) duvera_ma_pristup(id) přes RLS klienta (vyloučený / nečtenář → odmítnuto),
//   3) teprve pak zápis admin klientem + audit (bez obsahu).
// F2: papírové podněty a kontrola schránky (metodik), nastavení (ředitel).
// F3: eskalace — přizvání dalšího čtenáře se systémovou zprávou pro pisatele.
// Metodika (migrace 191): vyřazení nevhodného, kontrola ve dvojici, závazek
// mlčenlivosti, zveřejnění měsíční zprávy.

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { overeniProAkci, overitKod, poslatOverovaciKod, zrusitOvereni } from '@/lib/duvera/overeni'
import { zasifruj } from '@/lib/duvera/crypto'
import type { Stav } from '@/lib/duvera/ctenar-data'
import { jeTema, type Tema } from '@/lib/duvera/temata'
import { ZAVAZEK_VERZE } from '@/lib/duvera/zavazek'
import { jeMesic } from '@/lib/duvera/mesicni-zprava'
import { vypocitejZpravu } from '@/lib/duvera/zprava-data'
import { dnesPraha, jeMetodik, jeReditel, nactiLidi, vlozSystemovouZpravu } from '@/lib/duvera/data'
import { upozornitCtenare } from '@/lib/duvera/notify'
import { MAX_FOTO_B, TYPY_FOTO, smazFoto, ulozFoto } from '@/lib/duvera/fotky'

type Vysledek = { ok: true } | { ok: false; chyba: string }

const NEOVERENO = 'Ověření vypršelo. Obnovte stránku a ověřte se znovu.'
const BEZ_PRAVA = 'K tomuto podnětu nemáte přístup.'
const MAX_TEXT = 5000

async function pristup(id: string): Promise<{ staffId: string } | { chyba: string }> {
  const ja = await overeniProAkci()
  if (!ja) return { chyba: NEOVERENO }
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.rpc('duvera_ma_pristup', { p_podnet: id })
  if (data !== true) return { chyba: BEZ_PRAVA }
  return { staffId: ja.staffId }
}

function cisty(t: unknown): string | null {
  if (typeof t !== 'string') return null
  const s = t.replace(/\r\n/g, '\n').trim()
  return s.length >= 1 && s.length <= MAX_TEXT ? s : null
}

// ─── Ověření ─────────────────────────────────────────────────────────────────

export async function poslatKod() {
  return poslatOverovaciKod()
}

export async function overit(kod: string) {
  return overitKod(kod)
}

export async function odhlasitSchranku(): Promise<void> {
  await zrusitOvereni()
}

// ─── Podnět ──────────────────────────────────────────────────────────────────

export async function odpovedet(id: string, textVstup: string): Promise<Vysledek> {
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }
  const text = cisty(textVstup)
  if (!text) return { ok: false, chyba: `Odpověď musí mít 1–${MAX_TEXT} znaků.` }

  const admin = createSupabaseAdmin()
  const { data: podnet } = await admin.from('duvera_podnet').select('stav, prvni_reakce_at, zdroj').eq('id', id).maybeSingle()
  if (!podnet) return { ok: false, chyba: BEZ_PRAVA }
  if (podnet.zdroj === 'papir') return { ok: false, chyba: 'Papírový podnět nemá konverzaci — použijte interní poznámku.' }

  const ted = new Date().toISOString()
  const { error } = await admin
    .from('duvera_zprava')
    .insert({ podnet_id: id, autor: 'skola', staff_id: p.staffId, body_enc: zasifruj(text), created_at: ted })
  if (error) return { ok: false, chyba: 'Odpověď se nepodařilo uložit.' }

  await admin
    .from('duvera_podnet')
    .update({
      posledni_skola_at: ted,
      pripominka_stupen: 0,
      ...(podnet.prvni_reakce_at ? {} : { prvni_reakce_at: ted }),
      ...(podnet.stav === 'novy' ? { stav: 'resi_se' } : {}),
    })
    .eq('id', id)
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'odpovedel' })
  revalidatePath(`/dashboard/duvera/${id}`)
  return { ok: true }
}

export async function poznamka(id: string, textVstup: string): Promise<Vysledek> {
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }
  const text = cisty(textVstup)
  if (!text) return { ok: false, chyba: `Poznámka musí mít 1–${MAX_TEXT} znaků.` }

  const admin = createSupabaseAdmin()
  const { error } = await admin
    .from('duvera_zprava')
    .insert({ podnet_id: id, autor: 'skola', staff_id: p.staffId, interni: true, body_enc: zasifruj(text) })
  if (error) return { ok: false, chyba: 'Poznámku se nepodařilo uložit.' }
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'poznamka' })
  revalidatePath(`/dashboard/duvera/${id}`)
  return { ok: true }
}

async function smazatPo(admin: ReturnType<typeof createSupabaseAdmin>): Promise<string> {
  const { data: nast } = await admin.from('duvera_nastaveni').select('retence_mesice').maybeSingle()
  const d = new Date(`${dnesPraha()}T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + (nast?.retence_mesice ?? 12))
  return d.toISOString().slice(0, 10)
}

export async function zmenitStav(id: string, stav: Stav): Promise<Vysledek> {
  if (!['novy', 'resi_se', 'uzavreno'].includes(stav)) return { ok: false, chyba: 'Neplatný stav.' }
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }

  const admin = createSupabaseAdmin()
  let zmena: { stav: Stav; uzavreno_at: string | null; smazat_po: string | null; vyrazeno_at?: null }
  if (stav === 'uzavreno') {
    zmena = { stav, uzavreno_at: new Date().toISOString(), smazat_po: await smazatPo(admin) }
  } else {
    zmena = { stav, uzavreno_at: null, smazat_po: null, vyrazeno_at: null }
  }
  const { error } = await admin.from('duvera_podnet').update(zmena).eq('id', id)
  if (error) return { ok: false, chyba: 'Stav se nepodařilo změnit.' }
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'zmenil_stav', detail: { stav } })
  revalidatePath(`/dashboard/duvera/${id}`)
  revalidatePath('/dashboard/duvera')
  return { ok: true }
}

export async function zmenitTema(id: string, tema: Tema | ''): Promise<Vysledek> {
  if (tema && !jeTema(tema)) return { ok: false, chyba: 'Neplatné téma.' }
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }

  const admin = createSupabaseAdmin()
  const { error } = await admin.from('duvera_podnet').update({ tema: tema || null }).eq('id', id)
  if (error) return { ok: false, chyba: 'Téma se nepodařilo uložit.' }
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'zmenil_tema', detail: { tema: tema || null } })
  revalidatePath(`/dashboard/duvera/${id}`)
  return { ok: true }
}

// ─── Vyřazení nevhodného příspěvku (metodika, migrace 191) ─────────────────

const MAX_DUVOD = 300

/**
 * Uzavře podnět jako nevhodný (urážlivý, bez smyslu, zjevný žert). Pisatel
 * dostane systémovou zprávu — nic se neděje potichu (P3). Znovuotevření
 * (zmenitStav) vyřazení zruší.
 */
export async function vyradit(id: string, duvodVstup: string): Promise<Vysledek> {
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }
  const duvod = typeof duvodVstup === 'string' ? duvodVstup.trim() : ''
  if (duvod.length > MAX_DUVOD) return { ok: false, chyba: `Důvod může mít nejvýš ${MAX_DUVOD} znaků.` }

  const admin = createSupabaseAdmin()
  const { data: podnet } = await admin.from('duvera_podnet').select('zdroj, stav').eq('id', id).maybeSingle()
  if (!podnet) return { ok: false, chyba: BEZ_PRAVA }
  const ted = new Date().toISOString()
  const { error } = await admin
    .from('duvera_podnet')
    .update({ stav: 'uzavreno', uzavreno_at: ted, vyrazeno_at: ted, smazat_po: await smazatPo(admin) })
    .eq('id', id)
  if (error) return { ok: false, chyba: 'Podnět se nepodařilo vyřadit.' }

  if (podnet.zdroj === 'web') {
    await vlozSystemovouZpravu(
      admin,
      id,
      `Zprávu jsme vyřadili, protože neodpovídá pravidlům schránky${duvod ? ` (${duvod})` : ''}. ` +
        'Jestli tě ale opravdu něco trápí, napiš nám prosím novou zprávu — rádi odpovíme.',
    )
  }
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'vyradil' })
  revalidatePath(`/dashboard/duvera/${id}`)
  revalidatePath('/dashboard/duvera')
  return { ok: true }
}

// ─── Eskalace (F3) ──────────────────────────────────────────────────────────

const MAX_VZKAZ = 500

/**
 * Přizve dalšího čtenáře. Vyloučeného ani stávajícího čtenáře přidat nejde
 * (PK podnet+staff to hlídá i v DB). Pisatel dostane systémovou zprávu se
 * jménem (P3 — žádní tiší čtenáři) a volitelným vzkazem.
 */
export async function eskalovat(id: string, staffId: string, vzkazVstup: string): Promise<Vysledek> {
  const p = await pristup(id)
  if ('chyba' in p) return { ok: false, chyba: p.chyba }
  const vzkaz = typeof vzkazVstup === 'string' ? vzkazVstup.trim() : ''
  if (vzkaz.length > MAX_VZKAZ) return { ok: false, chyba: `Vzkaz může mít nejvýš ${MAX_VZKAZ} znaků.` }

  const admin = createSupabaseAdmin()
  const [{ data: ctenari }, lide] = await Promise.all([
    admin.from('duvera_ctenar').select('staff_id, role').eq('podnet_id', id),
    nactiLidi(admin),
  ])
  const stavajici = (ctenari ?? []).find((c) => c.staff_id === staffId)
  if (stavajici?.role === 'vyloucen') return { ok: false, chyba: 'Pisatel si nepřeje, aby tato osoba zprávu četla.' }
  if (stavajici) return { ok: false, chyba: 'Tato osoba už podnět čte.' }
  const kdo = lide.vsichni.find((z) => z.id === staffId)
  if (!kdo) return { ok: false, chyba: 'Vyberte aktivního zaměstnance.' }

  const { error } = await admin.from('duvera_ctenar').insert({
    podnet_id: id,
    staff_id: staffId,
    role: 'eskalace',
    pridal: p.staffId,
    duvod_enc: vzkaz ? zasifruj(vzkaz) : null,
  })
  if (error) return { ok: false, chyba: 'Čtenáře se nepodařilo přidat.' }

  await vlozSystemovouZpravu(admin, id, `Ke zprávě se přidal(a) ${kdo.jmeno}.${vzkaz ? ` ${vzkaz}` : ''}`)
  await admin.from('duvera_audit').insert({ podnet_id: id, staff_id: p.staffId, akce: 'eskaloval', detail: { staff_id: staffId } })
  after(() => upozornitCtenare(id, 'eskalace', { jenStaffIds: [staffId] }))
  revalidatePath(`/dashboard/duvera/${id}`)
  return { ok: true }
}

// ─── Papírové podněty a kontrola schránky (F2) ──────────────────────────────

const TYPY = ['zak', 'rodic', 'neuvedeno'] as const
const RE_DATUM = /^\d{4}-\d{2}-\d{2}$/

function posunDny(datum: string, dny: number): string {
  const d = new Date(`${datum}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dny)
  return d.toISOString().slice(0, 10)
}

export interface PapirovyPodnet {
  prijato: string
  typ: (typeof TYPY)[number]
  trida: string
  tema: Tema | ''
  text: string
  dalsi: string | null
  vylouceni: string[]
}

/** Metodik zapíše lístek z fyzické schránky. Čtenář = metodik (+ volitelně další). */
export async function zapsatPapir(v: PapirovyPodnet): Promise<{ ok: true; id: string } | { ok: false; chyba: string }> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId))) return { ok: false, chyba: 'Papírové podněty zapisuje metodik prevence.' }

  const dnes = dnesPraha()
  if (!RE_DATUM.test(v.prijato) || v.prijato > dnes || v.prijato < posunDny(dnes, -60)) {
    return { ok: false, chyba: 'Datum vybrání musí být v posledních 60 dnech.' }
  }
  if (!TYPY.includes(v.typ)) return { ok: false, chyba: 'Neplatný typ pisatele.' }
  const trida = (v.trida ?? '').trim()
  if (trida.length > 40) return { ok: false, chyba: 'Třída je příliš dlouhá.' }
  if (v.tema && !jeTema(v.tema)) return { ok: false, chyba: 'Neplatné téma.' }
  const text = (v.text ?? '').replace(/\r\n/g, '\n').trim()
  if (text.length > MAX_TEXT) return { ok: false, chyba: `Přepis může mít nejvýš ${MAX_TEXT} znaků.` }

  const lide = await nactiLidi(admin)
  const aktivni = new Set(lide.vsichni.map((z) => z.id))
  const vylouceni = [...new Set(v.vylouceni ?? [])]
  if (vylouceni.length > lide.maxVyloucenych) return { ok: false, chyba: `Vyloučit jde nejvýš ${lide.maxVyloucenych} osoby.` }
  if (vylouceni.some((id) => !aktivni.has(id))) return { ok: false, chyba: 'Neplatný výběr vyloučených.' }
  if (vylouceni.includes(ja.staffId)) {
    return { ok: false, chyba: 'Lístek vylučuje vás — předejte ho prosím jinému čtenáři ze seznamu náhradníků.' }
  }
  const dalsi = v.dalsi || null
  if (dalsi && (!aktivni.has(dalsi) || dalsi === ja.staffId || vylouceni.includes(dalsi))) {
    return { ok: false, chyba: 'Neplatný druhý čtenář.' }
  }

  const ctenari = [
    { staff_id: ja.staffId, role: 'vybrany' },
    ...(dalsi ? [{ staff_id: dalsi, role: 'druhy' }] : []),
    ...vylouceni.map((id) => ({ staff_id: id, role: 'vyloucen' })),
  ]
  const { data: id, error } = await admin.rpc('duvera_zaloz_papir', {
    p_staff_id: ja.staffId,
    p_prijato_datum: v.prijato,
    p_typ_pisatele: v.typ,
    p_trida_text: trida,
    p_tema: v.tema || '',
    p_body_enc: text ? zasifruj(text) : '',
    p_ctenari: ctenari,
  })
  if (error || !id) return { ok: false, chyba: 'Podnět se nepodařilo uložit.' }
  if (dalsi) after(() => upozornitCtenare(id, 'novy_podnet', { jenStaffIds: [dalsi] }))
  revalidatePath('/dashboard/duvera')
  return { ok: true, id }
}

/** Záznam o vybrání fyzické schránky (metodik nebo ředitel). */
export async function zapsatKontrolu(
  datum: string,
  pocet: number,
  poznamkaVstup: string,
  druhaOsobaVstup: string,
): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) {
    return { ok: false, chyba: 'Kontrolu schránky zapisuje metodik prevence nebo ředitel.' }
  }
  const dnes = dnesPraha()
  if (!RE_DATUM.test(datum) || datum > dnes || datum < posunDny(dnes, -60)) return { ok: false, chyba: 'Neplatné datum.' }
  if (!Number.isInteger(pocet) || pocet < 0 || pocet > 500) return { ok: false, chyba: 'Neplatný počet lístků.' }
  const pozn = (poznamkaVstup ?? '').trim()
  if (pozn.length > 500) return { ok: false, chyba: 'Poznámka může mít nejvýš 500 znaků.' }
  const druha = (druhaOsobaVstup ?? '').trim()
  if (druha.length > 80) return { ok: false, chyba: 'Jméno druhé osoby může mít nejvýš 80 znaků.' }

  const { error } = await admin
    .from('duvera_kontrola')
    .insert({ datum, staff_id: ja.staffId, pocet_listku: pocet, poznamka: pozn || null, druha_osoba: druha || null })
  if (error) return { ok: false, chyba: 'Kontrolu se nepodařilo uložit.' }
  revalidatePath('/dashboard/duvera/papir')
  revalidatePath('/dashboard/duvera/prehled')
  return { ok: true }
}

// ─── Nastavení (F2, ředitel) ────────────────────────────────────────────────

export interface NastaveniVstup {
  uzkySeznam: string[]
  nahradnici: string[]
  lhutaPripominka: number
  lhutaEskalace: number
  retenceMesice: number
  maxVyloucenych: number
}

export async function ulozitNastaveni(v: NastaveniVstup): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeReditel(admin, ja.staffId))) return { ok: false, chyba: 'Nastavení mění jen ředitel.' }

  const lide = await nactiLidi(admin)
  const aktivni = new Set(lide.vsichni.map((z) => z.id))
  const uzky = [...new Set(v.uzkySeznam ?? [])]
  const nahradnici = [...new Set((v.nahradnici ?? []).filter(Boolean))]
  if (uzky.some((id) => !aktivni.has(id)) || nahradnici.some((id) => !aktivni.has(id))) {
    return { ok: false, chyba: 'Výběr obsahuje neaktivního zaměstnance.' }
  }
  if (nahradnici.length < 2) return { ok: false, chyba: 'Vyberte aspoň 2 různé náhradníky (pojistka, když pisatel vyloučí výchozí čtenáře).' }
  const cele = (n: number, od: number, do_: number) => Number.isInteger(n) && n >= od && n <= do_
  if (!cele(v.lhutaPripominka, 1, 10)) return { ok: false, chyba: 'Lhůta připomínky musí být 1–10 školních dnů.' }
  if (!cele(v.lhutaEskalace, v.lhutaPripominka + 1, 20)) return { ok: false, chyba: 'Lhůta eskalace musí být delší než připomínka (nejvýš 20 dnů).' }
  if (!cele(v.retenceMesice, 1, 60)) return { ok: false, chyba: 'Doba uchování musí být 1–60 měsíců.' }
  if (!cele(v.maxVyloucenych, 0, 5)) return { ok: false, chyba: 'Počet vyloučených musí být 0–5.' }

  const { error } = await admin
    .from('duvera_nastaveni')
    .update({
      uzky_seznam: uzky,
      nahradnici,
      lhuta_pripominka_dny: v.lhutaPripominka,
      lhuta_eskalace_dny: v.lhutaEskalace,
      retence_mesice: v.retenceMesice,
      max_vyloucenych: v.maxVyloucenych,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
  if (error) return { ok: false, chyba: 'Nastavení se nepodařilo uložit.' }
  revalidatePath('/dashboard/duvera/prehled')
  return { ok: true }
}

// ─── Fotky do „Komu se svěřit“ (T8, ředitel) ────────────────────────────────

export async function nahratFotku(formData: FormData): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeReditel(admin, ja.staffId))) return { ok: false, chyba: 'Fotky nahrává jen ředitel.' }

  const staffId = formData.get('staffId')
  const soubor = formData.get('foto')
  if (typeof staffId !== 'string' || !(soubor instanceof File)) return { ok: false, chyba: 'Chybí soubor.' }
  const lide = await nactiLidi(admin)
  if (!lide.vsichni.some((z) => z.id === staffId)) return { ok: false, chyba: 'Neplatný zaměstnanec.' }
  if (!(soubor.type in TYPY_FOTO)) return { ok: false, chyba: 'Nahrajte JPG, PNG nebo WebP.' }
  if (soubor.size > MAX_FOTO_B) return { ok: false, chyba: 'Fotka je příliš velká.' }

  try {
    await ulozFoto(admin, staffId, await soubor.arrayBuffer(), soubor.type)
  } catch {
    return { ok: false, chyba: 'Fotku se nepodařilo uložit.' }
  }
  revalidatePath('/dashboard/duvera/prehled')
  return { ok: true }
}

export async function smazatFotku(staffId: string): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeReditel(admin, ja.staffId))) return { ok: false, chyba: 'Fotky maže jen ředitel.' }
  await smazFoto(admin, staffId)
  revalidatePath('/dashboard/duvera/prehled')
  return { ok: true }
}

// ─── Závazek mlčenlivosti (metodika, migrace 191) ───────────────────────────

export async function potvrditZavazek(): Promise<Vysledek> {
  const ja = await overeniProAkci({ bezZavazku: true })
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  const { error } = await admin
    .from('duvera_zavazek')
    .upsert({ staff_id: ja.staffId, verze: ZAVAZEK_VERZE }, { onConflict: 'staff_id,verze', ignoreDuplicates: true })
  if (error) return { ok: false, chyba: 'Potvrzení se nepodařilo uložit.' }
  revalidatePath('/dashboard/duvera', 'layout')
  return { ok: true }
}

// ─── Měsíční zpráva (metodika, migrace 191) ─────────────────────────────────

const MAX_KOMENTAR = 1500

/** Zveřejní (nebo přepíše) zprávu za měsíc. Čísla se spočítají znovu teď. */
export async function zverejnitZpravu(mesic: string, komentarVstup: string): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) {
    return { ok: false, chyba: 'Měsíční zprávu zveřejňuje metodik prevence nebo ředitel.' }
  }
  if (!jeMesic(mesic) || mesic > dnesPraha()) return { ok: false, chyba: 'Neplatný měsíc.' }
  const komentar = (komentarVstup ?? '').replace(/\r\n/g, '\n').trim()
  if (komentar.length > MAX_KOMENTAR) return { ok: false, chyba: `Komentář může mít nejvýš ${MAX_KOMENTAR} znaků.` }

  const data = await vypocitejZpravu(admin, mesic)
  const { error } = await admin.from('duvera_mesicni_zprava').upsert(
    { mesic, data: { ...data }, komentar: komentar || null, zverejnil: ja.staffId, zverejneno_at: new Date().toISOString() },
    { onConflict: 'mesic' },
  )
  if (error) return { ok: false, chyba: 'Zprávu se nepodařilo zveřejnit.' }
  revalidatePath('/dashboard/duvera/zprava')
  revalidatePath('/duvera/zpravy')
  return { ok: true }
}

export async function stahnoutZpravu(mesic: string): Promise<Vysledek> {
  const ja = await overeniProAkci()
  if (!ja) return { ok: false, chyba: NEOVERENO }
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) {
    return { ok: false, chyba: 'Zprávu stahuje metodik prevence nebo ředitel.' }
  }
  if (!jeMesic(mesic)) return { ok: false, chyba: 'Neplatný měsíc.' }
  await admin.from('duvera_mesicni_zprava').delete().eq('mesic', mesic)
  revalidatePath('/dashboard/duvera/zprava')
  revalidatePath('/duvera/zpravy')
  return { ok: true }
}

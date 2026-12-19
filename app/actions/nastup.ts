'use server'

// app/actions/nastup.ts
// Server actions NOVÉHO ZAMĚSTNANCE během nástupu (TRD Zaměstnanci F1 §4–6, PR N2).
// Dotazník se zapisuje jen přes RPC nastup_uloz / nastup_odeslat (migrace 208),
// které hlídají vlastnictví (user_id = auth.uid()) a stav. Přílohy jdou přes
// admin klienta do privátního bucketu — vlastnictví a stav ověřujeme tady,
// čtením nástupu klientem uživatele (RLS self select).

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { chybaNastupu } from '@/lib/zamestnanci/nastup'
import type { Json } from '@/types/database'
import { normalizujDotaznik, validujDotaznik, type ChybaPole } from '@/lib/zamestnanci/dotaznik'
import {
  DRUHY_PRILOH, infoObjektu, jeCestaNastupu, MAX_PRILOHA_B, novaCesta, pripravUpload,
  signedUrl, smazSoubory, TYPY_PRILOH,
} from '@/lib/zamestnanci/storage'
import { odkazNaNastupy, upozornitReditele } from '@/lib/zamestnanci/upozorneni'

/** Dotazník → Json pro RPC (strukturálně čisté JSON hodnoty). */
function jakoJson(v: unknown): Json {
  return JSON.parse(JSON.stringify(v)) as Json
}

type Vysledek<T = undefined> = { ok: true; data: T } | { ok: false; chyba: string }

const EDITOVATELNE = ['pozvan', 'rozpracovan', 'vracen']

/** Vlastní nástup přihlášeného uživatele (RLS self select) nebo chyba. */
async function mujNastup(nastupId: string) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, chyba: chybaNastupu('NASTUP_NEPRIHLASEN') } as const
  const { data: nastup } = await supabase
    .from('zamestnanec_nastup')
    .select('id, jmeno, prijmeni, stav, data')
    .eq('id', nastupId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!nastup) return { ok: false, chyba: chybaNastupu('NASTUP_NENALEZEN') } as const
  return { ok: true, supabase, user, nastup } as const
}

export async function ulozDotaznik(nastupId: string, data: unknown): Promise<Vysledek<{ chyby: ChybaPole[] }>> {
  const m = await mujNastup(nastupId)
  if (!m.ok) return { ok: false, chyba: m.chyba }
  const d = normalizujDotaznik(data)
  const { error } = await m.supabase.rpc('nastup_uloz', { p_id: nastupId, p_data: jakoJson(d) })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }
  return { ok: true, data: { chyby: validujDotaznik(d, { naOdeslani: false }) } }
}

export async function odeslatDotaznik(nastupId: string, data: unknown): Promise<Vysledek<{ chyby: ChybaPole[] }>> {
  const m = await mujNastup(nastupId)
  if (!m.ok) return { ok: false, chyba: m.chyba }

  const d = normalizujDotaznik(data)
  const { error: ulozErr } = await m.supabase.rpc('nastup_uloz', { p_id: nastupId, p_data: jakoJson(d) })
  if (ulozErr) return { ok: false, chyba: chybaNastupu(ulozErr.message) }

  const chyby = validujDotaznik(d, { naOdeslani: true })
  if (chyby.length) return { ok: true, data: { chyby } }

  const { data: nastaveni } = await m.supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle()
  if (!nastaveni?.prohlaseni_md?.trim() || !nastaveni?.gdpr_md?.trim()) {
    return { ok: false, chyba: 'Dotazník zatím nejde odeslat — škola ještě nedoplnila texty prohlášení. Dejte prosím vědět řediteli.' }
  }

  const { error } = await m.supabase.rpc('nastup_odeslat', { p_id: nastupId })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }

  const opakovane = m.nastup.stav === 'vracen'
  const jmeno = `${d.identita.jmeno} ${d.identita.prijmeni}`.trim() || `${m.nastup.jmeno} ${m.nastup.prijmeni}`
  after(() =>
    upozornitReditele(
      `📝 **${jmeno}** ${opakovane ? 'opravil(a) a znovu odeslal(a)' : 'odeslal(a)'} osobní dotazník k nástupu.\n${odkazNaNastupy(nastupId)}`,
    ),
  )
  revalidatePath('/nastup')
  return { ok: true, data: { chyby: [] } }
}

// ── Přílohy ─────────────────────────────────────────────────────────────────

export async function pripravPrilohu(
  nastupId: string,
  soubor: { mime: string; velikost: number },
): Promise<Vysledek<{ path: string; token: string }>> {
  const m = await mujNastup(nastupId)
  if (!m.ok) return { ok: false, chyba: m.chyba }
  if (!EDITOVATELNE.includes(m.nastup.stav)) return { ok: false, chyba: chybaNastupu('NASTUP_NELZE_UPRAVIT') }
  if (!TYPY_PRILOH[soubor.mime]) return { ok: false, chyba: 'Nahrát jde PDF nebo obrázek (JPG, PNG, WEBP).' }
  if (soubor.velikost > MAX_PRILOHA_B) return { ok: false, chyba: 'Soubor je větší než 10 MB.' }

  const admin = createSupabaseAdmin()
  const { count } = await admin.from('zamestnanec_priloha').select('id', { count: 'exact', head: true }).eq('nastup_id', nastupId)
  if ((count ?? 0) >= 20) return { ok: false, chyba: 'Nahrát jde nejvýš 20 příloh.' }

  try {
    return { ok: true, data: await pripravUpload(admin, novaCesta(nastupId, soubor.mime)) }
  } catch (e) {
    return { ok: false, chyba: (e as Error).message }
  }
}

export async function potvrditPrilohu(
  nastupId: string,
  vstup: { cesta: string; druh: string; nazev: string },
): Promise<Vysledek> {
  const m = await mujNastup(nastupId)
  if (!m.ok) return { ok: false, chyba: m.chyba }
  if (!EDITOVATELNE.includes(m.nastup.stav)) return { ok: false, chyba: chybaNastupu('NASTUP_NELZE_UPRAVIT') }
  if (!jeCestaNastupu(nastupId, vstup.cesta)) return { ok: false, chyba: 'Neplatná cesta souboru.' }
  if (!DRUHY_PRILOH[vstup.druh]) return { ok: false, chyba: 'Vyberte druh přílohy.' }

  const admin = createSupabaseAdmin()
  const info = await infoObjektu(admin, vstup.cesta)
  if (!info) return { ok: false, chyba: 'Soubor se nenahrál. Zkuste to znovu.' }
  if (info.velikost > MAX_PRILOHA_B || !TYPY_PRILOH[info.mime]) {
    await smazSoubory(admin, [vstup.cesta]).catch(() => {})
    return { ok: false, chyba: 'Soubor má nepovolený typ nebo velikost.' }
  }

  const { error } = await admin.from('zamestnanec_priloha').insert({
    nastup_id: nastupId,
    druh: vstup.druh,
    cesta: vstup.cesta,
    nazev_souboru: vstup.nazev.slice(0, 200) || null,
    mime: info.mime,
    velikost: info.velikost,
    nahral: m.user.id,
  })
  if (error) return { ok: false, chyba: `Přílohu se nepodařilo uložit: ${error.message}` }
  revalidatePath('/nastup')
  return { ok: true, data: undefined }
}

export async function smazatPrilohu(nastupId: string, prilohaId: string): Promise<Vysledek> {
  const m = await mujNastup(nastupId)
  if (!m.ok) return { ok: false, chyba: m.chyba }
  if (!EDITOVATELNE.includes(m.nastup.stav)) return { ok: false, chyba: chybaNastupu('NASTUP_NELZE_UPRAVIT') }

  const admin = createSupabaseAdmin()
  const { data: p } = await admin.from('zamestnanec_priloha').select('id, cesta')
    .eq('id', prilohaId).eq('nastup_id', nastupId).maybeSingle()
  if (!p) return { ok: false, chyba: 'Příloha nenalezena.' }
  try {
    await smazSoubory(admin, [p.cesta])
  } catch (e) {
    return { ok: false, chyba: (e as Error).message }
  }
  await admin.from('zamestnanec_priloha').delete().eq('id', p.id)
  revalidatePath('/nastup')
  return { ok: true, data: undefined }
}

/** Odkaz ke stažení přílohy — vlastník nástupu nebo ředitel (rozhoduje RLS čtení řádku). */
export async function odkazNaPrilohu(prilohaId: string): Promise<Vysledek<{ url: string }>> {
  const supabase = await createSupabaseServerClient()
  const { data: p } = await supabase.from('zamestnanec_priloha').select('cesta, nazev_souboru').eq('id', prilohaId).maybeSingle()
  if (!p) return { ok: false, chyba: 'Příloha nenalezena.' }
  try {
    return { ok: true, data: { url: await signedUrl(createSupabaseAdmin(), p.cesta, p.nazev_souboru) } }
  } catch (e) {
    return { ok: false, chyba: (e as Error).message }
  }
}

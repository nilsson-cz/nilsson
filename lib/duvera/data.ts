import 'server-only'

// lib/duvera/data.ts
// Datová vrstva schránky důvěry pro server (service role).
// Veřejná část (/duvera) NIKDY nečte přihlášení — proto admin klient a žádné
// createSupabaseServerClient() (TRD §0, zásada 2).

import { createSupabaseAdmin } from '@/lib/supabase-server'
import { computeSchoolYear } from '@/lib/school-year'
import { desifruj, zasifruj } from './crypto'
import { LIMITY, KLIC_GLOBALNI, prekroceno, zacatekOkna, type DruhPokusu, type Limit } from './limity'

export type Admin = ReturnType<typeof createSupabaseAdmin>

/** Dnešní datum v Praze 'RRRR-MM-DD'. */
export function dnesPraha(now: Date = new Date()): string {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' })
}

// ─── Zaměstnanci ─────────────────────────────────────────────────────────────

export interface Zamestnanec {
  id: string
  jmeno: string
  /** Popisek do výběru „Komu se svěřit" (metodik prevence, třída 3. A …). */
  popisek: string | null
  email: string
}

export interface Lide {
  /** Všichni aktivní zaměstnanci (bez role readonly), seřazení podle příjmení. */
  vsichni: Zamestnanec[]
  /** Aktivní metodici prevence ve stabilním pořadí. */
  metodici: string[]
  /** Užší seznam pro „Komu se svěřit" (nastavení, jinak výchozí). */
  uzkySeznam: string[]
  /** Náhradníci v pořadí (nastavení, jinak VP a ředitel). */
  nahradnici: string[]
  maxVyloucenych: number
}

async function aktivniSkolniRok(admin: Admin): Promise<string> {
  const { data } = await admin.from('school_year_config').select('active_year').eq('id', 1).maybeSingle()
  return data?.active_year ?? computeSchoolYear(new Date())
}

export async function nactiLidi(admin: Admin): Promise<Lide> {
  const dnes = dnesPraha()
  const rok = await aktivniSkolniRok(admin)

  const [{ data: staff }, { data: role }, { data: sg }, { data: nast }] = await Promise.all([
    admin.from('staff').select('id, first_name, last_name, role, email, employment_end'),
    admin.from('staff_roles').select('staff_id, valid_from, valid_to').eq('role', 'metodik_prevence'),
    admin.from('staff_groups').select('staff_id, group_id, valid_to').eq('school_year', rok),
    admin.from('duvera_nastaveni').select('uzky_seznam, nahradnici, max_vyloucenych').maybeSingle(),
  ])

  const aktivni = (staff ?? []).filter(
    (s) => s.role !== 'readonly' && (!s.employment_end || s.employment_end >= dnes),
  )
  const aktivniIds = new Set(aktivni.map((s) => s.id))

  const metodici = [
    ...new Set(
      (role ?? [])
        .filter((r) => r.valid_from <= dnes && (!r.valid_to || r.valid_to >= dnes) && aktivniIds.has(r.staff_id))
        .sort((a, b) => a.valid_from.localeCompare(b.valid_from) || a.staff_id.localeCompare(b.staff_id))
        .map((r) => r.staff_id),
    ),
  ]

  const platneSg = (sg ?? []).filter((r) => !r.valid_to || r.valid_to >= dnes)
  const groupIds = [...new Set(platneSg.map((r) => r.group_id))]
  const { data: groups } = groupIds.length
    ? await admin.from('groups').select('id, name').in('id', groupIds)
    : { data: [] as { id: string; name: string }[] }
  const nazevSkupiny = new Map((groups ?? []).map((g) => [g.id, g.name]))
  const tridyZamestnance = new Map<string, string[]>()
  for (const r of platneSg) {
    const n = nazevSkupiny.get(r.group_id)
    if (!n) continue
    tridyZamestnance.set(r.staff_id, [...(tridyZamestnance.get(r.staff_id) ?? []), n])
  }

  const metodikSet = new Set(metodici)
  const popisek = (s: (typeof aktivni)[number]): string | null => {
    const casti: string[] = []
    if (metodikSet.has(s.id)) casti.push('metodik prevence')
    if (s.role === 'director') casti.push('vedení školy')
    if (s.role === 'vp') casti.push('výchovné poradenství')
    const tridy = tridyZamestnance.get(s.id)
    if (tridy?.length) casti.push(tridy.sort((a, b) => a.localeCompare(b, 'cs')).join(', '))
    return casti.length ? casti.join(' · ') : null
  }

  const vsichni: Zamestnanec[] = [...aktivni]
    .sort((a, b) => a.last_name.localeCompare(b.last_name, 'cs') || a.first_name.localeCompare(b.first_name, 'cs'))
    .map((s) => ({ id: s.id, jmeno: `${s.first_name} ${s.last_name}`, popisek: popisek(s), email: s.email }))

  const jenAktivni = (ids: readonly string[] | null | undefined) => (ids ?? []).filter((id) => aktivniIds.has(id))
  const podleRole = (r: string) => aktivni.filter((s) => s.role === r).map((s) => s.id)

  const uzkyNastaveny = jenAktivni(nast?.uzky_seznam)
  const uzkySeznam = uzkyNastaveny.length
    ? uzkyNastaveny
    : [...new Set([...metodici, ...podleRole('vp'), ...podleRole('director'), ...tridyZamestnance.keys()])]
        .filter((id) => aktivniIds.has(id))

  const nahradniciNastaveni = jenAktivni(nast?.nahradnici)
  const nahradnici = nahradniciNastaveni.length
    ? nahradniciNastaveni
    : [...new Set([...podleRole('vp'), ...podleRole('director')])]

  return { vsichni, metodici, uzkySeznam, nahradnici, maxVyloucenych: nast?.max_vyloucenych ?? 3 }
}

/** Třídy aktivního školního roku pro volitelné pole „Třída" (jen názvy). */
export async function nactiTridy(admin: Admin): Promise<string[]> {
  const rok = await aktivniSkolniRok(admin)
  const { data } = await admin.from('groups').select('name').eq('school_year', rok)
  return [...new Set((data ?? []).map((g) => g.name))].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }))
}

// ─── Limity ──────────────────────────────────────────────────────────────────

/** Aktuální počet pokusů v okně (bez zvýšení). */
export async function pocetPokusu(admin: Admin, klic: string, druh: DruhPokusu, limit: Limit): Promise<number> {
  const { data } = await admin
    .from('duvera_pokus')
    .select('pocet')
    .eq('klic', klic)
    .eq('druh', druh)
    .eq('okno', zacatekOkna(new Date(), limit.oknoMin).toISOString())
    .maybeSingle()
  return data?.pocet ?? 0
}

/** Je limit vyčerpán (další pokus by ho překročil)? */
export async function limitVycerpan(admin: Admin, klic: string, druh: DruhPokusu, limit: Limit): Promise<boolean> {
  return (await pocetPokusu(admin, klic, druh, limit)) >= limit.max
}

/** Zaznamená pokus; vrátí true, pokud tím byl limit překročen. Při chybě DB fail-closed. */
export async function zaznamenejPokus(admin: Admin, klic: string, druh: DruhPokusu, limit: Limit): Promise<boolean> {
  const { data, error } = await admin.rpc('duvera_pokus_inc', {
    p_klic: klic,
    p_druh: druh,
    p_okno: zacatekOkna(new Date(), limit.oknoMin).toISOString(),
  })
  if (error || typeof data !== 'number') {
    console.error('[duvera] pokus_inc selhal')
    return true
  }
  return prekroceno(data, limit)
}

/** Globální brzda hádání kódů (TRD §5.3). */
export async function hadaniGlobalneZastaveno(admin: Admin): Promise<boolean> {
  return limitVycerpan(admin, KLIC_GLOBALNI, 'kod_chyba', LIMITY.kodChybaGlobalne)
}

// ─── Podnět a konverzace pisatele ───────────────────────────────────────────

export interface PodnetPisatele {
  id: string
  stav: 'novy' | 'resi_se' | 'uzavreno'
  pisatelNavrhUzavrit: boolean
}

export async function najdiPodnetPodleHmac(admin: Admin, hmac: string): Promise<PodnetPisatele | null> {
  const { data } = await admin
    .from('duvera_podnet')
    .select('id, stav, pisatel_navrh_uzavrit_at, anonymizovano_at')
    .eq('code_hmac', hmac)
    .eq('zdroj', 'web')
    .maybeSingle()
  if (!data || data.anonymizovano_at) return null
  return {
    id: data.id,
    stav: data.stav as PodnetPisatele['stav'],
    pisatelNavrhUzavrit: Boolean(data.pisatel_navrh_uzavrit_at),
  }
}

export interface ZpravaPisatele {
  id: string
  autor: 'pisatel' | 'skola' | 'system'
  /** Jméno zaměstnance u odpovědi školy. */
  jmeno: string | null
  text: string
  kdy: string
}

/** Konverzace, jak ji vidí pisatel: bez interních poznámek, dešifrovaná. */
export async function nactiKonverzaciPisatele(
  admin: Admin,
  podnetId: string,
): Promise<{ zpravy: ZpravaPisatele[]; ctenari: string[] }> {
  const [{ data: zpravy }, { data: ctenari }] = await Promise.all([
    admin
      .from('duvera_zprava')
      .select('id, autor, staff_id, body_enc, created_at')
      .eq('podnet_id', podnetId)
      .eq('interni', false)
      .order('created_at', { ascending: true }),
    admin.from('duvera_ctenar').select('staff_id, role').eq('podnet_id', podnetId),
  ])

  const ctenariIds = (ctenari ?? []).filter((c) => c.role !== 'vyloucen').map((c) => c.staff_id)
  const autori = (zpravy ?? []).map((z) => z.staff_id).filter((id): id is string => Boolean(id))
  const ids = [...new Set([...ctenariIds, ...autori])]
  const { data: staff } = ids.length
    ? await admin.from('staff').select('id, first_name, last_name').in('id', ids)
    : { data: [] as { id: string; first_name: string; last_name: string }[] }
  const jmeno = new Map((staff ?? []).map((s) => [s.id, `${s.first_name} ${s.last_name}`]))

  return {
    zpravy: (zpravy ?? []).map((z) => ({
      id: z.id,
      autor: z.autor as ZpravaPisatele['autor'],
      jmeno: z.staff_id ? (jmeno.get(z.staff_id) ?? null) : null,
      text: desifruj(z.body_enc) ?? '(Zprávu se nepodařilo načíst.)',
      kdy: z.created_at,
    })),
    ctenari: ctenariIds.map((id) => jmeno.get(id)).filter((j): j is string => Boolean(j)),
  }
}

// ─── Role ────────────────────────────────────────────────────────────────────

/** Má zaměstnanec dnes platnou roli metodik_prevence? (TRD §2.3) */
export async function jeMetodik(admin: Admin, staffId: string): Promise<boolean> {
  const dnes = dnesPraha()
  const { data } = await admin
    .from('staff_roles')
    .select('valid_from, valid_to')
    .eq('staff_id', staffId)
    .eq('role', 'metodik_prevence')
  return (data ?? []).some((r) => r.valid_from <= dnes && (!r.valid_to || r.valid_to >= dnes))
}

/** Je zaměstnanec ředitel (staff.role)? */
export async function jeReditel(admin: Admin, staffId: string): Promise<boolean> {
  const { data } = await admin.from('staff').select('role').eq('id', staffId).maybeSingle()
  return data?.role === 'director'
}

// ─── Systémové zprávy ───────────────────────────────────────────────────────

/**
 * Systémová zpráva do konverzace (vidí ji pisatel i čtenáři), např. že se
 * přidal další čtenář (P3: žádní tiší čtenáři). Šifrovaně jako ostatní zprávy.
 */
export async function vlozSystemovouZpravu(admin: Admin, podnetId: string, text: string): Promise<boolean> {
  const { error } = await admin
    .from('duvera_zprava')
    .insert({ podnet_id: podnetId, autor: 'system', body_enc: zasifruj(text) })
  return !error
}

// ─── Školní kalendář ─────────────────────────────────────────────────────────

/** Dny bez výuky (school_holidays) od data `od` do dneška včetně. Service role, bez cookies. */
export async function nactiVolno(admin: Admin, od: string): Promise<Set<string>> {
  const { data } = await admin.from('school_holidays').select('datum').gte('datum', od).lte('datum', dnesPraha())
  return new Set((data ?? []).map((h) => String(h.datum)))
}

import 'server-only'
import { Resend } from 'resend'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { discordFetch } from '@/lib/discord-bot'
import { isSafeMode, publicBaseUrl } from '@/lib/mikrozpravy/env'
import { isPushConfigured, sendPush } from '@/lib/push/web-push'
import { DNY, dnesPraha, isoDenVTydnu } from '@/lib/odchody'
import { isWeekend } from '@/lib/school-calendar'

// lib/odchody-notify.ts
// Odchody ze školy F2 (migrace 193) — oznámení denních výjimek:
//   - Discord kanál #odchody (bot, ne webhook): zpráva se zmínkou příjemců (D6)
//     a tlačítkem „Převzít"; po převzetí se zpráva upraví; změna/zrušení = přeškrtnutí
//     + nová zpráva; eskalace @here; ranní souhrn; tichá zpráva o změně trvalého nastavení.
//   - E-mail/push rodičům: kopie změny zapsané personálem (D8), eskalace nepřevzaté.
// V Discordu jen minimum: jméno + třída, čas, způsob, jméno osoby. Žádné telefony.
// Vždy admin (service role) klient.
//
// Env: DISCORD_ODCHODY_CHANNEL_ID (produkce), DISCORD_ODCHODY_TEST_CHANNEL_ID (náhledy/lokál,
// nepovinné — bez něj se mimo produkci do Discordu nic neposílá), MICRO_SCHOOL_PHONE,
// MICRO_TEST_GUARDIAN_IDS (mimo produkci jen tito rodiče).

export type Admin = SupabaseClient<Database>
type Vyjimka = Database['public']['Tables']['odchod_vyjimka']['Row']

const SUPPRESS_NOTIFICATIONS = 4096
const COMPONENT_PREVZIT = 'od:prevzit'
export const ODCHOD_CID_PREVZIT = COMPONENT_PREVZIT

export function odchodyChannelId(): string | null {
  const id = isSafeMode() ? process.env.DISCORD_ODCHODY_TEST_CHANNEL_ID : process.env.DISCORD_ODCHODY_CHANNEL_ID
  return id?.trim() || null
}

// ── Čas v Praze ─────────────────────────────────────────────────────────────

export function casPraha(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d)
}

export function minutyDne(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(':').map((n) => parseInt(n, 10))
  return h * 60 + m
}

/** „dnes" / „zítra" / „út 9. 12." */
export function popisDne(datum: string, dnes: string = dnesPraha()): string {
  if (datum === dnes) return 'dnes'
  const zitra = new Date(`${dnes}T12:00:00Z`)
  zitra.setUTCDate(zitra.getUTCDate() + 1)
  if (datum === zitra.toISOString().slice(0, 10)) return 'zítra'
  const den = DNY.find((d) => d.den === isoDenVTydnu(datum))?.kratce.toLowerCase() ?? ''
  const [, m, d] = datum.split('-').map((n) => parseInt(n, 10))
  return `${den} ${d}. ${m}.`
}

// ── Načtení detailu výjimky (bez embedů) ────────────────────────────────────

export interface VyjimkaDetail {
  v: Vyjimka
  zak: string          // „Jan Novák"
  krestni: string      // „Jan"
  trida: string | null
  osoba: string | null // pověřená osoba (jméno)
  prevzal: string | null
  zadalStaff: string | null
}

async function staffJmeno(admin: Admin, id: string | null): Promise<string | null> {
  if (!id) return null
  const { data } = await admin.from('staff').select('first_name, last_name').eq('id', id).maybeSingle()
  return data ? `${data.first_name} ${data.last_name.slice(0, 1)}.` : null
}

export async function tridaZaka(admin: Admin, studentId: string, datum: string): Promise<string | null> {
  const { data: gm } = await admin.from('group_memberships')
    .select('group_id, valid_to').eq('student_id', studentId)
  const aktivni = (gm ?? []).filter((g) => !g.valid_to || g.valid_to >= datum).map((g) => g.group_id)
  if (aktivni.length === 0) return null
  const { data: gr } = await admin.from('groups').select('name').in('id', aktivni)
  return (gr ?? []).map((g) => g.name).sort().join(', ') || null
}

export async function nacistVyjimku(admin: Admin, id: string): Promise<VyjimkaDetail | null> {
  const { data: v } = await admin.from('odchod_vyjimka').select('*').eq('id', id).maybeSingle()
  if (!v) return null
  const [{ data: st }, trida, osobaRow, prevzal, zadalStaff] = await Promise.all([
    admin.from('students').select('first_name, last_name').eq('id', v.student_id).maybeSingle(),
    tridaZaka(admin, v.student_id, v.datum),
    v.osoba_id
      ? admin.from('poverena_osoba').select('jmeno').eq('id', v.osoba_id).maybeSingle()
      : Promise.resolve({ data: null }),
    staffJmeno(admin, v.prevzal_staff_id),
    staffJmeno(admin, v.zadal_staff_id),
  ])
  return {
    v,
    zak: st ? `${st.first_name} ${st.last_name}` : 'Žák',
    krestni: st?.first_name ?? 'dítě',
    trida,
    osoba: osobaRow.data?.jmeno ?? null,
    prevzal,
    zadalStaff,
  }
}

// ── Texty ───────────────────────────────────────────────────────────────────

export function popisZpusobu(d: Pick<VyjimkaDetail, 'osoba'> & { v: Pick<Vyjimka, 'zpusob' | 'jina_jmeno'> }): string {
  switch (d.v.zpusob) {
    case 'samo': return 'odchází **samo**'
    case 'zz': return 'vyzvedne zákonný zástupce'
    case 'osoba': return d.osoba ? `vyzvedne **${d.osoba}** (pověřená osoba)` : 'vyzvedne pověřená osoba'
    case 'jina_osoba': return `vyzvedne **${d.v.jina_jmeno ?? 'jiná osoba'}** (jednorázově, ověřit totožnost dokladem)`
    default: return d.v.zpusob
  }
}

const ZDROJ_LABEL: Record<string, string> = {
  portal: 'rodič v portálu',
  telefon: 'telefonát rodiče',
  osobne: 'rodič osobně',
  email: 'e-mail rodiče',
}

function radkyVyjimky(d: VyjimkaDetail, dnes: string): string[] {
  const kdo = d.trida ? `${d.zak} (${d.trida})` : d.zak
  const zadal = d.v.zdroj === 'portal'
    ? ZDROJ_LABEL.portal
    : `${ZDROJ_LABEL[d.v.zdroj] ?? d.v.zdroj}, zapsal(a) ${d.zadalStaff ?? 'personál'}`
  const radky = [
    `🚪 **Změna odchodu – ${popisDne(d.v.datum, dnes)} ${d.v.cas.slice(0, 5)}**`,
    `${kdo} · ${popisZpusobu(d)}`,
    `_Zdroj: ${zadal}_`,
  ]
  if (d.v.druzina_puvodni) radky.push('_Na tento den odhlášeno z družiny._')
  return radky
}

function preskrtnout(radky: string[]): string {
  return radky.map((r) => `~~${r.replace(/~~/g, '')}~~`).join('\n')
}

interface DiscordZprava {
  content: string
  components: unknown[]
  allowed_mentions: { parse?: string[]; users?: string[] }
}

function zminky(mentions: string[]): string {
  return mentions.map((m) => `<@${m}>`).join(' ')
}

function zpravaVyjimky(d: VyjimkaDetail, mentions: string[], dnes: string): DiscordZprava {
  const radky = radkyVyjimky(d, dnes)
  if (d.v.prevzato_at) {
    radky.push(`✅ Převzal(a) **${d.prevzal ?? 'personál'}** ${casPraha(new Date(d.v.prevzato_at))}`)
    if (mentions.length) radky.push(zminky(mentions))
    return { content: radky.join('\n'), components: [], allowed_mentions: { users: mentions } }
  }
  if (mentions.length) radky.push(zminky(mentions))
  return {
    content: radky.join('\n'),
    allowed_mentions: { users: mentions },
    components: [{
      type: 1,
      components: [{ type: 2, style: 3, custom_id: `${COMPONENT_PREVZIT}:${d.v.id}`, label: 'Převzít' }],
    }],
  }
}

/** Zpráva po převzetí (pro editaci zprávy v kanálu, i z interakce). */
export function zpravaPoPrevzeti(d: VyjimkaDetail): DiscordZprava {
  return zpravaVyjimky(d, [], dnesPraha())
}

// ── Příjemci (D6) ───────────────────────────────────────────────────────────

/** Čas odchodu podle trvalého pověření na daný den (service role nemůže volat odchod_efektivni). */
async function trvalyCas(admin: Admin, studentId: string, datum: string): Promise<string | null> {
  const { data: p } = await admin.from('odchod_povereni').select('id')
    .eq('student_id', studentId).is('nahrazeno_at', null).maybeSingle()
  if (!p) return null
  const { data: r } = await admin.from('odchod_pravidlo').select('cas')
    .eq('povereni_id', p.id).eq('den_v_tydnu', isoDenVTydnu(datum)).maybeSingle()
  return r?.cas ?? null
}

async function prijemci(admin: Admin, v: Vyjimka, extraCas?: string | null): Promise<string[]> {
  const casy = [v.cas, await trvalyCas(admin, v.student_id, v.datum), extraCas ?? null]
    .filter((c): c is string => !!c)
  const { data, error } = await admin.rpc('odchod_prijemci', {
    p_student_id: v.student_id, p_datum: v.datum, p_casy: casy,
  })
  if (error) console.error('[odchody/prijemci]', error)
  return [...new Set((data ?? []).map((r) => r.discord_user_id).filter((x): x is string => !!x))]
}

// ── Discord ─────────────────────────────────────────────────────────────────

async function postZprava(
  admin: Admin,
  druh: 'vyjimka' | 'eskalace' | 'souhrn' | 'povereni',
  body: Partial<DiscordZprava> & { flags?: number },
  vyjimkaId: string | null,
): Promise<string | null> {
  const channel = odchodyChannelId()
  if (!channel) return null
  const msg = await discordFetch(`/channels/${channel}/messages`, { method: 'POST', body }) as { id?: string } | null
  if (!msg?.id) return null
  await admin.from('odchod_discord_zprava').insert({ channel_id: channel, message_id: msg.id, druh, vyjimka_id: vyjimkaId })
  return msg.id
}

async function zpravaVyjimkyRow(admin: Admin, vyjimkaId: string) {
  const { data } = await admin.from('odchod_discord_zprava').select('channel_id, message_id')
    .eq('vyjimka_id', vyjimkaId).eq('druh', 'vyjimka').is('smazano_at', null)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  return data
}

async function upravitZpravu(admin: Admin, vyjimkaId: string, body: DiscordZprava) {
  const row = await zpravaVyjimkyRow(admin, vyjimkaId)
  if (!row) return
  await discordFetch(`/channels/${row.channel_id}/messages/${row.message_id}`, { method: 'PATCH', body })
    .catch((e) => console.error('[odchody/discord] edit', e))
}

/** Přeškrtne zprávu staré výjimky (změna/zrušení). */
async function preskrtnoutVyjimku(admin: Admin, stara: VyjimkaDetail, pozn: string, dnes: string) {
  await upravitZpravu(admin, stara.v.id, {
    content: `${preskrtnout(radkyVyjimky(stara, dnes))}\n${pozn}`,
    components: [],
    allowed_mentions: { parse: [] },
  })
}

/**
 * Nová (nebo změněná) výjimka → zpráva do #odchody. U změny se původní zpráva přeškrtne.
 * Zápis personálem (D8) je rovnou převzatý: zpráva bez tlačítka, ZZ dostanou kopii e-mailem.
 */
export async function oznamitVyjimku(admin: Admin, id: string): Promise<void> {
  const d = await nacistVyjimku(admin, id)
  if (!d || d.v.zruseno_at) return
  const dnes = dnesPraha()

  const { data: stara } = await admin.from('odchod_vyjimka').select('id, cas')
    .eq('nahrazeno_id', id).maybeSingle()
  if (stara) {
    const sd = await nacistVyjimku(admin, stara.id)
    if (sd) await preskrtnoutVyjimku(admin, sd, '↪️ _Změněno – platí nová zpráva níže._', dnes)
  }

  if (odchodyChannelId()) {
    const mentions = await prijemci(admin, d.v, stara?.cas)
    // Zapsal-li personál (D8), je rovnou převzato: příjemci se dozví, tlačítko odpadá.
    await postZprava(admin, 'vyjimka', { ...zpravaVyjimky(d, mentions, dnes) }, id)
  }

  if (d.v.zdroj !== 'portal') await kopieZZ(admin, d)
}

/** Zrušená výjimka → přeškrtnout + nová zpráva se zmínkou. */
export async function oznamitZruseni(admin: Admin, id: string): Promise<void> {
  const d = await nacistVyjimku(admin, id)
  if (!d) return
  const dnes = dnesPraha()
  await preskrtnoutVyjimku(admin, d, '🚫 _Zrušeno._', dnes)
  if (!odchodyChannelId()) return
  const mentions = await prijemci(admin, d.v)
  const kdo = d.trida ? `${d.zak} (${d.trida})` : d.zak
  const radky = [
    `↩️ **Zrušena změna odchodu – ${popisDne(d.v.datum, dnes)}**`,
    `${kdo} · platí trvalé nastavení odchodu.`,
  ]
  if (d.v.druzina_puvodni) radky.push('_Přihlášení do družiny na tento den vráceno._')
  if (mentions.length) radky.push(zminky(mentions))
  await postZprava(admin, 'vyjimka', { content: radky.join('\n'), allowed_mentions: { users: mentions } }, null)
}

/** Převzetí v IS → upravit zprávu v kanálu. */
export async function oznamitPrevzeti(admin: Admin, id: string): Promise<void> {
  const d = await nacistVyjimku(admin, id)
  if (!d) return
  await upravitZpravu(admin, id, zpravaPoPrevzeti(d))
}

/**
 * Převzetí tlačítkem v Discordu. Vrací tělo pro úpravu zprávy, nebo jméno toho,
 * kdo už převzal dřív.
 */
export async function prevzitZDiscordu(
  admin: Admin, vyjimkaId: string, staffId: string,
): Promise<{ ok: true; body: DiscordZprava } | { ok: false; error: string }> {
  const { data: upd } = await admin.from('odchod_vyjimka')
    .update({ prevzal_staff_id: staffId, prevzato_at: new Date().toISOString(), prevzato_kanal: 'discord' })
    .eq('id', vyjimkaId).is('prevzato_at', null).is('zruseno_at', null)
    .select('id')
  const d = await nacistVyjimku(admin, vyjimkaId)
  if (!d) return { ok: false, error: 'Změna nenalezena.' }
  if (!upd?.length) {
    if (d.v.zruseno_at) return { ok: false, error: 'Tahle změna už byla zrušena nebo nahrazena.' }
    return { ok: false, error: `Už převzal(a) ${d.prevzal ?? 'někdo jiný'}.` }
  }
  return { ok: true, body: zpravaPoPrevzeti(d) }
}

/** Tichá zpráva o změně trvalého nastavení (bez zmínek, bez notifikace). */
export async function oznamitZmenuPovereni(admin: Admin, studentId: string, zadal: string): Promise<void> {
  if (!odchodyChannelId()) return
  const dnes = dnesPraha()
  const [{ data: st }, trida, { data: p }] = await Promise.all([
    admin.from('students').select('first_name, last_name').eq('id', studentId).maybeSingle(),
    tridaZaka(admin, studentId, dnes),
    admin.from('odchod_povereni').select('id').eq('student_id', studentId).is('nahrazeno_at', null).maybeSingle(),
  ])
  if (!st || !p) return
  const { data: pravidla } = await admin.from('odchod_pravidlo')
    .select('den_v_tydnu, cas, zpusob, osoba_id').eq('povereni_id', p.id).order('den_v_tydnu')
  const osobaIds = (pravidla ?? []).map((r) => r.osoba_id).filter((x): x is string => !!x)
  const { data: osoby } = osobaIds.length
    ? await admin.from('poverena_osoba').select('id, jmeno').in('id', osobaIds)
    : { data: [] as { id: string; jmeno: string }[] }
  const tyden = (pravidla ?? []).map((r) => {
    const den = DNY.find((x) => x.den === r.den_v_tydnu)?.kratce ?? '?'
    const zp = r.zpusob === 'samo' ? 'samo'
      : r.zpusob === 'osoba' ? ((osoby ?? []).find((o) => o.id === r.osoba_id)?.jmeno ?? 'pověřená osoba')
      : 'ZZ'
    return `${den} ${r.cas.slice(0, 5)} ${zp}`
  }).join(' · ')
  const kdo = trida ? `${st.first_name} ${st.last_name} (${trida})` : `${st.first_name} ${st.last_name}`
  await postZprava(admin, 'povereni', {
    content: `ℹ️ Trvalé nastavení odchodu změněno (${zadal}): ${kdo}\n${tyden || '_bez pravidel_'}`,
    flags: SUPPRESS_NOTIFICATIONS,
    allowed_mentions: { parse: [] },
  }, null)
}

// ── Rodiče: e-mail + push ───────────────────────────────────────────────────

function testGuardianIds(): Set<string> {
  return new Set((process.env.MICRO_TEST_GUARDIAN_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean))
}

async function zakonniZastupci(admin: Admin, studentId: string, jen?: string | null) {
  const { data: links } = await admin.from('student_guardian_links')
    .select('guardian_id').eq('student_id', studentId).eq('je_zakonny_zastupce', true).is('platnost_do', null)
  let ids = (links ?? []).map((l) => l.guardian_id)
  if (jen) ids = ids.filter((x) => x === jen)
  if (isSafeMode()) {
    const allow = testGuardianIds()
    ids = ids.filter((x) => allow.has(x))
  }
  if (ids.length === 0) return []
  const { data } = await admin.from('guardians').select('id, email').in('id', ids)
  return data ?? []
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c))
}

function prostyText(s: string): string {
  return s.replace(/\*\*|_/g, '')
}

async function poslatEmaily(to: string[], subject: string, odstavce: string[]): Promise<void> {
  if (to.length === 0 || !process.env.RESEND_API_KEY) return
  const resend = new Resend(process.env.RESEND_API_KEY)
  const html = odstavce.map((p) => `<p>${escapeHtml(p)}</p>`).join('')
  const { error } = await resend.batch.send(to.map((email) => ({
    from: 'ZŠ Vilekula <nilsson@zsvilekula.cz>',
    to: email,
    subject,
    text: odstavce.join('\n\n'),
    html,
  })))
  if (error) console.error('[odchody/email]', error)
}

/** D8: změnu zapsanou personálem dostanou všichni ZZ dítěte e-mailem. */
async function kopieZZ(admin: Admin, d: VyjimkaDetail): Promise<void> {
  const zz = await zakonniZastupci(admin, d.v.student_id)
  const to = zz.map((g) => g.email).filter((e): e is string => !!e)
  const tel = process.env.MICRO_SCHOOL_PHONE
  const kdy = `${popisDne(d.v.datum)} (${d.v.datum.split('-').reverse().join('. ')}) v ${d.v.cas.slice(0, 5)}`
  await poslatEmaily(to, `Změna odchodu: ${d.krestni} – ${popisDne(d.v.datum)} ${d.v.cas.slice(0, 5)}`, [
    'Dobrý den,',
    `na základě vašeho sdělení (${ZDROJ_LABEL[d.v.zdroj] ?? d.v.zdroj}) jsme zapsali jednorázovou změnu odchodu: ${d.zak} ${kdy} – ${prostyText(popisZpusobu(d))}.`,
    ...(d.v.druzina_puvodni ? ['Na tento den jsme dítě odhlásili z družiny.'] : []),
    `Pokud to neodpovídá, ozvěte se nám prosím${tel ? ` na ${tel}` : ''}. Změnu vidíte i v portálu: ${publicBaseUrl()}/portal/odchody`,
    'ZŠ Vilekula',
  ])
}

/** Eskalace: nikdo změnu nepřevzal → rodiči, který ji zadal, e-mail + push s telefonem školy. */
async function upozornitRodice(admin: Admin, d: VyjimkaDetail): Promise<void> {
  const zz = await zakonniZastupci(admin, d.v.student_id, d.v.zadal_guardian_id)
  if (zz.length === 0) return
  const tel = process.env.MICRO_SCHOOL_PHONE
  const text = `Změnu odchodu (${d.krestni}, ${popisDne(d.v.datum)} ${d.v.cas.slice(0, 5)}) zatím nikdo ve škole nepotvrdil.${tel ? ` Pro jistotu prosím zavolejte na ${tel}.` : ' Pro jistotu prosím zavolejte do školy.'}`

  await poslatEmaily(zz.map((g) => g.email).filter((e): e is string => !!e),
    `Změna odchodu zatím nepotvrzena: ${d.krestni}`, ['Dobrý den,', text, 'ZŠ Vilekula'])

  if (!isPushConfigured()) return
  const { data: subs } = await admin.from('push_subscriptions')
    .select('id, endpoint, p256dh, auth').in('guardian_id', zz.map((g) => g.id)).is('revoked_at', null)
  for (const s of subs ?? []) {
    const r = await sendPush(s, {
      v: 1, title: 'Změna odchodu nepotvrzena', body: text, url: '/portal/odchody', tag: `od-${d.v.id}`, urgent: true,
    }, { urgent: true, ttlSeconds: 2 * 3600 })
    const now = new Date().toISOString()
    if (!r.ok && r.gone) {
      await admin.from('push_subscriptions').update({ revoked_at: now, revoke_reason: 'gone', updated_at: now }).eq('id', s.id)
    }
  }
}

// ── Tick (volá /api/cron/odchody-tick každou minutu ve školní době) ─────────

export interface TickVysledek { dohnano: number; eskalace: number; souhrn: boolean; smazano: number }

export async function odchodyTick(admin: Admin, now: Date = new Date()): Promise<TickVysledek> {
  const out: TickVysledek = { dohnano: 0, eskalace: 0, souhrn: false, smazano: 0 }
  const dnes = dnesPraha(now)
  const ted = minutyDne(casPraha(now))
  const { data: n } = await admin.from('odchod_nastaveni').select('*').eq('id', 1).maybeSingle()
  if (!n) return out

  // 1) Dohnat výjimky, ke kterým se nepodařilo poslat zprávu (after() selhal).
  if (odchodyChannelId()) {
    const pred1min = new Date(now.getTime() - 60_000).toISOString()
    const { data: bezZpravy } = await admin.from('odchod_vyjimka').select('id')
      .gte('datum', dnes).is('zruseno_at', null).lt('created_at', pred1min)
      .gte('created_at', new Date(now.getTime() - 24 * 3600_000).toISOString())
    const ids = (bezZpravy ?? []).map((v) => v.id)
    if (ids.length) {
      const { data: maji } = await admin.from('odchod_discord_zprava').select('vyjimka_id').in('vyjimka_id', ids)
      const maSet = new Set((maji ?? []).map((m) => m.vyjimka_id))
      for (const id of ids.filter((x) => !maSet.has(x))) {
        await oznamitVyjimku(admin, id).catch((e) => console.error('[odchody/tick] dohnat', e))
        out.dohnano++
      }
    }
  }

  // 2) Eskalace nepřevzatých dnešních výjimek.
  const { data: cekajici } = await admin.from('odchod_vyjimka').select('id, cas, created_at')
    .eq('datum', dnes).is('zruseno_at', null).is('prevzato_at', null).is('eskalovano_at', null)
  for (const v of cekajici ?? []) {
    const vytvoreno = new Date(v.created_at)
    const zaklad = dnesPraha(vytvoreno) === dnes ? minutyDne(casPraha(vytvoreno)) : minutyDne(n.souhrn_cas)
    const lhuta = Math.min(zaklad + n.eskalace_min, Math.max(minutyDne(v.cas) - 15, zaklad + 5))
    if (ted < lhuta) continue

    // Označit jako první (idempotence při souběhu ticků).
    const { data: oznaceno } = await admin.from('odchod_vyjimka')
      .update({ eskalovano_at: now.toISOString() })
      .eq('id', v.id).is('eskalovano_at', null).is('prevzato_at', null).select('id')
    if (!oznaceno?.length) continue
    const d = await nacistVyjimku(admin, v.id)
    if (!d) continue
    out.eskalace++

    const row = await zpravaVyjimkyRow(admin, v.id)
    if (row && odchodyChannelId()) {
      const kdo = d.trida ? `${d.zak} (${d.trida})` : d.zak
      const msg = await discordFetch(`/channels/${row.channel_id}/messages`, {
        method: 'POST',
        body: {
          content: `@here ⚠️ **Nikdo nepřevzal změnu odchodu:** ${kdo} – ${d.v.cas.slice(0, 5)}. Převezměte ji prosím tlačítkem výše. Rodič dostal upozornění.`,
          allowed_mentions: { parse: ['everyone'] },
          message_reference: { message_id: row.message_id, fail_if_not_exists: false },
        },
      }).catch((e) => { console.error('[odchody/tick] eskalace', e); return null }) as { id?: string } | null
      if (msg?.id) {
        await admin.from('odchod_discord_zprava').insert({
          channel_id: row.channel_id, message_id: msg.id, druh: 'eskalace', vyjimka_id: v.id,
        })
      }
    }
    await upozornitRodice(admin, d).catch((e) => console.error('[odchody/tick] rodic', e))
  }

  // 3) Ranní souhrn (jednou denně ve školní den po souhrn_cas).
  // Okno 2 h — po pozdním nasazení / výpadku se souhrn v poledne neposílá.
  const souhrnMin = minutyDne(n.souhrn_cas)
  if (n.souhrn_odeslan_den !== dnes && ted >= souhrnMin && ted < souhrnMin + 120) {
    const { data: svatek } = await admin.from('school_holidays').select('datum').eq('datum', dnes).maybeSingle()
    const skolni = !isWeekend(dnes) && !svatek
    const { data: zamek } = await admin.from('odchod_nastaveni')
      .update({ souhrn_odeslan_den: dnes, updated_at: now.toISOString() })
      .eq('id', 1).or(`souhrn_odeslan_den.is.null,souhrn_odeslan_den.neq.${dnes}`).select('id')
    if (zamek?.length && skolni) {
      await ranniSouhrn(admin, dnes).catch((e) => console.error('[odchody/tick] souhrn', e))
      out.souhrn = true
    }
  }

  // 4) Úklid zpráv starších 14 dnů (jednou denně, po dávkách).
  if (n.uklid_den !== dnes) {
    const hranice = new Date(now.getTime() - 14 * 24 * 3600_000).toISOString()
    const { data: stare } = await admin.from('odchod_discord_zprava').select('id, channel_id, message_id')
      .is('smazano_at', null).lt('created_at', hranice).order('created_at').limit(40)
    for (const z of stare ?? []) {
      try {
        await discordFetch(`/channels/${z.channel_id}/messages/${z.message_id}`, { method: 'DELETE' })
      } catch (e) {
        // 404 = už smazaná; jiné chyby zalogovat, ale označit, ať se nezacyklí.
        console.error('[odchody/tick] uklid', e)
      }
      await admin.from('odchod_discord_zprava').update({ smazano_at: now.toISOString() }).eq('id', z.id)
      out.smazano++
    }
    if ((stare ?? []).length < 40) {
      await admin.from('odchod_nastaveni').update({ uklid_den: dnes }).eq('id', 1)
    }
  }

  return out
}

async function ranniSouhrn(admin: Admin, dnes: string): Promise<void> {
  if (!odchodyChannelId()) return
  const { data: vyj } = await admin.from('odchod_vyjimka').select('id, cas')
    .eq('datum', dnes).is('zruseno_at', null).order('cas')
  const detaily = (await Promise.all((vyj ?? []).map((v) => nacistVyjimku(admin, v.id))))
    .filter((d): d is VyjimkaDetail => d !== null)

  // Žáci bez trvalého pověření (aktivní, mají třídu v aktuálním roce).
  const { data: aktivni } = await admin.from('students').select('id').eq('status', 'active')
  const aktivniIds = (aktivni ?? []).map((s) => s.id)
  const { data: gm } = aktivniIds.length
    ? await admin.from('group_memberships').select('student_id, valid_to').in('student_id', aktivniIds)
    : { data: [] as { student_id: string; valid_to: string | null }[] }
  const veTride = new Set((gm ?? []).filter((g) => !g.valid_to || g.valid_to >= dnes).map((g) => g.student_id))
  const { data: pov } = await admin.from('odchod_povereni').select('student_id').is('nahrazeno_at', null)
  const sPov = new Set((pov ?? []).map((p) => p.student_id))
  const bezPovereni = [...veTride].filter((id) => !sPov.has(id)).length

  const radky = [`☀️ **Odchody – ${popisDne(dnes, dnes)} (${dnes.split('-').reverse().join('. ')})**`]
  if (detaily.length === 0) {
    radky.push('Dnes žádné jednorázové změny odchodu.')
  } else {
    radky.push(`Jednorázové změny (${detaily.length}):`)
    for (const d of detaily) {
      const kdo = d.trida ? `${d.zak} (${d.trida})` : d.zak
      const stav = d.v.prevzato_at ? `✅ ${d.prevzal ?? ''}` : '⏳ nepřevzato'
      radky.push(`• ${d.v.cas.slice(0, 5)} ${kdo} · ${popisZpusobu(d)} · ${stav}`)
    }
  }
  if (bezPovereni > 0) {
    radky.push(`_${bezPovereni} ${bezPovereni === 1 ? 'žák nemá' : bezPovereni < 5 ? 'žáci nemají' : 'žáků nemá'} od rodičů nastavený odchod._`)
  }
  await postZprava(admin, 'souhrn', {
    content: radky.join('\n').slice(0, 1990),
    allowed_mentions: { parse: [] },
  }, null)
}

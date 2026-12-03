import 'server-only'

// lib/duvera/overeni.ts
// Opětovné ověření zaměstnance pro schránku důvěry (TRD §7.1, T2).
// Přihlášení do IS je e-mailový OTP — hesla nejsou. Před vstupem do schránky
// proto posíláme vlastní 6místný kód e-mailem; po ověření podepsaná cookie
// (lib/duvera/overeni-cookie.ts) jen pro /dashboard/duvera.

import { randomInt } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { Resend } from 'resend'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniZamestnanec } from '@/lib/role'
import { stejnyHmac } from './kod'
import { maZavazek } from './zavazek'
import { OVERENI_COOKIE, OVERENI_PATH, hashKodu, overOvereni, podepisOvereni } from './overeni-cookie'

export interface Ctenar {
  staffId: string
  jmeno: string
  email: string
}

const KOD_PLATNOST_MIN = 10
const KOD_MAX_POKUSU = 5
const KODU_ZA_15_MIN = 3

const nyni = () => Math.floor(Date.now() / 1000)

/** Přihlášený aktivní zaměstnanec, jinak null. */
export async function aktualniZamestnanec(): Promise<Ctenar | null> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: s } = await supabase
    .from('staff')
    .select('id, first_name, last_name, email, employment_end')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!s || !jeAktivniZamestnanec(s.employment_end)) return null
  return { staffId: s.id, jmeno: `${s.first_name} ${s.last_name}`, email: s.email }
}

interface Volby {
  /** Jen pro stránku/akci samotného závazku mlčenlivosti. */
  bezZavazku?: boolean
}

/**
 * Pro stránky: bez platného ověření přesměruje na /dashboard/duvera/overeni,
 * bez potvrzeného závazku mlčenlivosti (migrace 191) na /dashboard/duvera/zavazek.
 */
export async function requireDuveraOvereni(zpet: string = OVERENI_PATH, volby: Volby = {}): Promise<Ctenar> {
  const ja = await aktualniZamestnanec()
  if (!ja) redirect('/login')
  const c = (await cookies()).get(OVERENI_COOKIE)?.value
  if (!overOvereni(c, ja.staffId, nyni())) {
    redirect(`${OVERENI_PATH}/overeni?zpet=${encodeURIComponent(zpet)}`)
  }
  if (!volby.bezZavazku && !(await maZavazek(createSupabaseAdmin(), ja.staffId))) {
    redirect(`${OVERENI_PATH}/zavazek?zpet=${encodeURIComponent(zpet)}`)
  }
  return ja
}

/** Pro server actions: ověří a prodlouží platnost. null = neověřeno nebo bez závazku. */
export async function overeniProAkci(volby: Volby = {}): Promise<Ctenar | null> {
  const ja = await aktualniZamestnanec()
  if (!ja) return null
  const store = await cookies()
  const platne = overOvereni(store.get(OVERENI_COOKIE)?.value, ja.staffId, nyni())
  if (!platne) return null
  if (!volby.bezZavazku && !(await maZavazek(createSupabaseAdmin(), ja.staffId))) return null
  nastavCookie(store, ja.staffId, platne.iat)
  return ja
}

function nastavCookie(store: Awaited<ReturnType<typeof cookies>>, staffId: string, iat: number) {
  const { hodnota, exp } = podepisOvereni(staffId, iat, nyni())
  store.set(OVERENI_COOKIE, hodnota, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: OVERENI_PATH,
    expires: new Date(exp * 1000),
  })
}

export async function zrusitOvereni(): Promise<void> {
  ;(await cookies()).set(OVERENI_COOKIE, '', { path: OVERENI_PATH, maxAge: 0 })
}

/** Pošle 6místný kód na e-mail zaměstnance. */
export async function poslatOverovaciKod(): Promise<{ ok: true; email: string } | { ok: false; chyba: string }> {
  const ja = await aktualniZamestnanec()
  if (!ja) return { ok: false, chyba: 'Nejste přihlášen(a).' }
  if (!process.env.DUVERA_CODE_PEPPER) return { ok: false, chyba: 'Schránka není nastavená (chybí klíč).' }

  const admin = createSupabaseAdmin()
  const od = new Date(Date.now() - 15 * 60_000).toISOString()
  const { count } = await admin
    .from('duvera_overeni')
    .select('id', { count: 'exact', head: true })
    .eq('staff_id', ja.staffId)
    .gte('created_at', od)
  if ((count ?? 0) >= KODU_ZA_15_MIN) return { ok: false, chyba: 'Kódů bylo posláno moc. Zkuste to za chvíli.' }

  // Starší nepoužité kódy zneplatnit.
  await admin
    .from('duvera_overeni')
    .update({ expires_at: new Date().toISOString() })
    .eq('staff_id', ja.staffId)
    .is('pouzito_at', null)

  const kod = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const { error } = await admin.from('duvera_overeni').insert({
    staff_id: ja.staffId,
    kod_hash: hashKodu(ja.staffId, kod),
    expires_at: new Date(Date.now() + KOD_PLATNOST_MIN * 60_000).toISOString(),
  })
  if (error) return { ok: false, chyba: 'Kód se nepodařilo vytvořit.' }

  if (!process.env.RESEND_API_KEY) {
    // Lokální vývoj bez e-mailu: kód jen do konzole serveru, nikdy v produkci.
    if (process.env.VERCEL_ENV !== 'production') console.log(`[duvera-overeni] DEV kód: ${kod}`)
    else return { ok: false, chyba: 'E-mail se nepodařilo odeslat.' }
  } else {
    const resend = new Resend(process.env.RESEND_API_KEY)
    // Neutrální předmět i text — bez zmínky o schránce důvěry (TRD §7.1).
    const { error: mailErr } = await resend.emails.send({
      from: 'ZŠ Vilekula <nilsson@zsvilekula.cz>',
      to: ja.email,
      subject: 'Ověřovací kód Nilsson',
      html: `<p>Váš ověřovací kód do IS Nilsson:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${kod}</p><p>Platí ${KOD_PLATNOST_MIN} minut. Pokud jste o kód nežádal(a), e-mail ignorujte.</p>`,
    })
    if (mailErr) return { ok: false, chyba: 'E-mail se nepodařilo odeslat.' }
  }
  const [jmeno, domena] = ja.email.split('@')
  return { ok: true, email: `${jmeno.slice(0, 2)}…@${domena ?? ''}` }
}

/** Ověří kód z e-mailu a nastaví cookie. */
export async function overitKod(kod: string): Promise<{ ok: true } | { ok: false; chyba: string }> {
  const ja = await aktualniZamestnanec()
  if (!ja) return { ok: false, chyba: 'Nejste přihlášen(a).' }
  const cisty = String(kod ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(cisty)) return { ok: false, chyba: 'Kód má 6 číslic.' }

  const admin = createSupabaseAdmin()
  const { data: zaznam } = await admin
    .from('duvera_overeni')
    .select('id, kod_hash, pokusy, expires_at')
    .eq('staff_id', ja.staffId)
    .is('pouzito_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!zaznam || zaznam.pokusy >= KOD_MAX_POKUSU) {
    return { ok: false, chyba: 'Kód vypršel nebo bylo moc pokusů. Pošlete si nový.' }
  }
  if (!stejnyHmac(zaznam.kod_hash, hashKodu(ja.staffId, cisty))) {
    await admin.from('duvera_overeni').update({ pokusy: zaznam.pokusy + 1 }).eq('id', zaznam.id)
    return { ok: false, chyba: 'Kód nesedí.' }
  }
  await admin.from('duvera_overeni').update({ pouzito_at: new Date().toISOString() }).eq('id', zaznam.id)
  nastavCookie(await cookies(), ja.staffId, nyni())
  return { ok: true }
}

'use server'

// app/actions/osobni-udaje.ts
// Zaměstnanec si v Můj profil opravuje osobní údaje (TRD Zaměstnanci F1 §7.3, PR N4).
// Zápis jen přes RPC osobni_udaje_uloz (vlastní řádek, trigger zaloguje změny);
// řediteli jde Discord DM s názvy změněných polí — bez hodnot (D10).

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniZamestnanec } from '@/lib/role'
import { chybaNastupu } from '@/lib/zamestnanci/nastup'
import {
  DOTAZNIK_VERZE, mapujNaJadro, normalizujDotaznik, popisZmen, validujDotaznik, zbytekDotazniku,
  type ChybaPole,
} from '@/lib/zamestnanci/dotaznik'
import { odkazNaZamestnance, upozornitReditele } from '@/lib/zamestnanci/upozorneni'
import type { Json } from '@/types/database'

export type VysledekProfilu =
  | { ok: true; chyby: ChybaPole[]; info?: string }
  | { ok: false; chyba: string }

function jakoJson(v: unknown): Json {
  return JSON.parse(JSON.stringify(v)) as Json
}

export async function ulozitOsobniUdaje(data: unknown): Promise<VysledekProfilu> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, chyba: chybaNastupu('NASTUP_NEPRIHLASEN') }
  const { data: me } = await supabase
    .from('staff')
    .select('id, first_name, last_name, employment_end')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!me || !jeAktivniZamestnanec(me.employment_end)) return { ok: false, chyba: chybaNastupu('NASTUP_NENI_ZAMESTNANEC') }

  // Jméno a příjmení mění ředitel — z formuláře se nepřebírají.
  const d = normalizujDotaznik(data)
  d.identita.jmeno = me.first_name
  d.identita.prijmeni = me.last_name
  d.potvrzeni = { pravdivost: true, gdpr: true }

  const chyby = validujDotaznik(d, { naOdeslani: true })
  if (chyby.length) return { ok: true, chyby }

  const { data: zmeny, error } = await supabase.rpc('osobni_udaje_uloz', {
    p_osobni: jakoJson({ ...mapujNaJadro(d), dotaznik_verze: DOTAZNIK_VERZE }),
    p_dotaznik: jakoJson(zbytekDotazniku(d)),
  })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }

  const klice = zmeny ?? []
  if (!klice.length) return { ok: true, chyby: [], info: 'Beze změny.' }

  const jmeno = `${me.first_name} ${me.last_name}`
  after(() =>
    upozornitReditele(
      `✏️ **${jmeno}** ${klice[0] === 'nove' ? 'vyplnil(a) své osobní údaje' : `změnil(a) osobní údaje: ${popisZmen(klice)}`}. `
      + `Formulář pro mzdovou účetní je potřeba vytisknout znovu.\n${odkazNaZamestnance()}`,
    ),
  )
  revalidatePath('/dashboard/muj-profil')
  revalidatePath('/dashboard/zamestnanci')
  return { ok: true, chyby: [], info: 'Uloženo. Ředitel dostal upozornění.' }
}

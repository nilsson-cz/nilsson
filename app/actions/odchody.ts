'use server'

// Odchody ze školy — trvalé pověření a pověřené osoby (migrace 192),
// denní výjimky s převzetím personálem (migrace 193).
// Zápis jen přes SECURITY DEFINER RPC; autorizaci (rodič dítěte / personál)
// hlídá DB. Tady jen základní validace, revalidace stránek a oznámení
// (Discord #odchody, e-mail) přes after() — uživatel na ně nečeká.

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import type { OdchodPravidlo, VyjimkaZpusob, VyjimkaZdroj } from '@/lib/odchody'
import {
  oznamitPrevzeti, oznamitVyjimku, oznamitZmenuPovereni, oznamitZruseni,
} from '@/lib/odchody-notify'

export type OdchodyResult =
  | { success: true; id?: string }
  | { success: false; error: string }

/** Hláška z RAISE EXCEPTION bez prefixu názvu funkce. */
function chyba(message: string | undefined, fallback: string): string {
  if (!message) return fallback
  return message.replace(/^[a-z_]+: /, '')
}

const CAS_RE = /^([01]\d|2[0-3]):[0-5]\d$/

function revalidate() {
  revalidatePath('/portal/odchody')
  revalidatePath('/portal')
  revalidatePath('/portal/druzina')
  revalidatePath('/dashboard/druzina/dochazka')
  revalidatePath('/dashboard/zaci/[id]', 'page')
}

/** Oznámení po odpovědi; chyba oznámení nesmí shodit uložení. */
function poOdpovedi(nazev: string, prace: (admin: ReturnType<typeof createSupabaseAdmin>) => Promise<void>) {
  after(async () => {
    try {
      await prace(createSupabaseAdmin())
    } catch (e) {
      console.error(`[odchody/${nazev}]`, e)
    }
  })
}

export async function ulozitOdchodPovereni(input: {
  studentId: string
  pravidla: OdchodPravidlo[]
}): Promise<OdchodyResult> {
  if (input.pravidla.length === 0) {
    return { success: false, error: 'Vyplňte odchod aspoň pro jeden den.' }
  }
  if (input.pravidla.some((p) => !CAS_RE.test(p.cas))) {
    return { success: false, error: 'Zadejte čas odchodu ve tvaru HH:MM.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('odchod_povereni_ulozit', {
    p_student_id: input.studentId,
    p_pravidla: input.pravidla.map((p) => ({
      den: p.den,
      cas: p.cas,
      zpusob: p.zpusob,
      osoba_id: p.zpusob === 'osoba' ? p.osoba_id : null,
    })),
  })

  if (error || !data) {
    console.error('[ulozitOdchodPovereni]', error)
    return { success: false, error: chyba(error?.message, 'Uložení se nepodařilo.') }
  }

  revalidate()
  const studentId = input.studentId
  poOdpovedi('povereni', (admin) => oznamitZmenuPovereni(admin, studentId, 'rodič v portálu'))
  return { success: true, id: data }
}

export async function ulozitPoverenouOsobu(input: {
  id?: string
  jmeno: string
  telefon: string
  vztah: string
  studentIds: string[]
}): Promise<OdchodyResult> {
  if (!input.jmeno.trim() || !input.telefon.trim()) {
    return { success: false, error: 'Vyplňte jméno i telefon.' }
  }
  if (input.studentIds.length === 0) {
    return { success: false, error: 'Vyberte aspoň jedno dítě.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('odchod_osoba_ulozit', {
    p_jmeno: input.jmeno,
    p_telefon: input.telefon,
    p_student_ids: input.studentIds,
    p_vztah: input.vztah.trim() || undefined,
    p_id: input.id,
  })

  if (error || !data) {
    console.error('[ulozitPoverenouOsobu]', error)
    return { success: false, error: chyba(error?.message, 'Uložení osoby se nepodařilo.') }
  }

  revalidate()
  return { success: true, id: data }
}

export async function odebratPoverenouOsobu(id: string): Promise<OdchodyResult> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('odchod_osoba_odebrat', { p_id: id })

  if (error) {
    console.error('[odebratPoverenouOsobu]', error)
    return { success: false, error: chyba(error.message, 'Odebrání osoby se nepodařilo.') }
  }

  revalidate()
  return { success: true }
}

// ── Denní výjimka (F2, migrace 193) ─────────────────────────────────────────

const DATUM_RE = /^\d{4}-\d{2}-\d{2}$/

export async function zadatVyjimku(input: {
  studentId: string
  datum: string
  cas: string
  zpusob: VyjimkaZpusob
  osobaId?: string | null
  jinaJmeno?: string
  jinaTelefon?: string
  jinaVztah?: string
  poznamka?: string
  zdroj: VyjimkaZdroj
}): Promise<OdchodyResult> {
  if (!DATUM_RE.test(input.datum)) return { success: false, error: 'Vyberte den.' }
  if (!CAS_RE.test(input.cas)) return { success: false, error: 'Zadejte čas odchodu ve tvaru HH:MM.' }
  if (input.zpusob === 'osoba' && !input.osobaId) {
    return { success: false, error: 'Vyberte, kdo dítě vyzvedne.' }
  }
  if (input.zpusob === 'jina_osoba' && (!input.jinaJmeno?.trim() || !input.jinaTelefon?.trim())) {
    return { success: false, error: 'U jiné osoby vyplňte jméno i telefon.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('odchod_vyjimka_set', {
    p_student_id: input.studentId,
    p_datum: input.datum,
    p_cas: input.cas,
    p_zpusob: input.zpusob,
    p_osoba_id: input.zpusob === 'osoba' ? input.osobaId ?? undefined : undefined,
    p_jina_jmeno: input.zpusob === 'jina_osoba' ? input.jinaJmeno : undefined,
    p_jina_telefon: input.zpusob === 'jina_osoba' ? input.jinaTelefon : undefined,
    p_jina_vztah: input.zpusob === 'jina_osoba' ? input.jinaVztah || undefined : undefined,
    p_poznamka: input.poznamka?.trim() || undefined,
    p_zdroj: input.zdroj,
  })

  if (error || !data) {
    console.error('[zadatVyjimku]', error)
    return { success: false, error: chyba(error?.message, 'Změnu se nepodařilo uložit.') }
  }

  revalidate()
  const id = data
  poOdpovedi('vyjimka', (admin) => oznamitVyjimku(admin, id))
  return { success: true, id }
}

export async function zrusitVyjimku(id: string): Promise<OdchodyResult> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('odchod_vyjimka_zrusit', { p_id: id })
  if (error) {
    console.error('[zrusitVyjimku]', error)
    return { success: false, error: chyba(error.message, 'Změnu se nepodařilo zrušit.') }
  }
  revalidate()
  poOdpovedi('zruseni', (admin) => oznamitZruseni(admin, id))
  return { success: true }
}

export async function prevzitVyjimku(id: string): Promise<OdchodyResult> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('odchod_vyjimka_prevzit', { p_id: id })
  if (error) {
    console.error('[prevzitVyjimku]', error)
    return { success: false, error: chyba(error.message, 'Převzetí se nepodařilo.') }
  }
  revalidate()
  if (!data) return { success: false, error: 'Změnu už převzal někdo jiný.' }
  poOdpovedi('prevzeti', (admin) => oznamitPrevzeti(admin, id))
  return { success: true }
}

'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import type { Database } from '@/types/database'
import { notifyDiscordMessage } from '@/lib/discord'
import { sendGuardianInvite } from '@/lib/enrollment/send-guardian-invite'
import { posliRegistracniCislo } from '@/lib/enrollment/send-registracni-cislo'
import { zkontrolujRodneCislo, pohlaviZRodnehoCisla, jeCeskeObcanstvi } from '@/lib/rodne-cislo'
import type {
  EnrollmentTyp,
  ValidaceAdresyVysledek,
  VekovaKlasifikace,
  EnrollmentSpecifickePotreby,
  EnrollmentPrestupDoporuceni,
  SkolaDruh,
  SpadovaSkolaNavrh,
  SkolaZRejstriku,
} from '@/lib/enrollment/types'
import { predchoziSkolaUpdate, type PredchoziSkolaInput } from '@/lib/enrollment/predchozi-skola'
import { odvodRokZapisuZDatumu } from '@/lib/enrollment/rok-zapisu'
import { DRUHY_ZASTUPCE_CHYBI, jeDruhyZastupceDuvod, pozvankaOdesla, type DruhyZastupceDuvod } from '@/lib/enrollment/druhy-zastupce'
import { navrhSpadoveSkoly, spadovaSkolaUpdate, type SpadovaSkolaInput } from '@/lib/enrollment/spadova-skola'

// ---------------------------------------------------------------------------
// Výsledkové typy
// ---------------------------------------------------------------------------

export type EnrollmentResult<T = void> =
  | ({ success: true } & ([T] extends [void] ? {} : { data: T }))
  | { success: false; error: string }

async function requireUser() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

// ---------------------------------------------------------------------------
// Rok zápisu žádosti — z data jejího založení (viz lib/enrollment/rok-zapisu.ts).
// ---------------------------------------------------------------------------

async function rokZapisuZadosti(supabase: any, appId: string): Promise<number> {
  const { data } = await supabase
    .from('enrollment_applications')
    .select('created_at')
    .eq('id', appId)
    .maybeSingle()
  return odvodRokZapisuZDatumu((data?.created_at as string | undefined) ?? new Date())
}

// ---------------------------------------------------------------------------
// 1) Založení nové žádosti — bootstrap RPC (migrace 043)
// ---------------------------------------------------------------------------

export async function createEnrollmentApplication(
  typ: EnrollmentTyp
): Promise<EnrollmentResult<{ id: string }>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const { data, error } = await supabase.rpc(
    'enrollment_create_application',
    { p_typ: typ }
  )

  if (error) {
    // Otevírací okno zavřené → srozumitelná hláška
    if (error.message?.includes('zápis není otevřený')) {
      return { success: false, error: 'Zápis aktuálně není otevřený.' }
    }
    if (error.message?.includes('ZAPIS_UZAVREN')) {
      return { success: false, error: 'Přihlášky k zápisu jsou už uzavřené.' }
    }
    return { success: false, error: 'Nepodařilo se založit žádost. Zkuste to znovu.' }
  }

  revalidatePath('/zapis')
  return { success: true, data: { id: data as string } }
}

// ---------------------------------------------------------------------------
// 2) RÚIAN validace adresy (enrollment_validate_address, migrace 041)
// ---------------------------------------------------------------------------

export async function validateEnrollmentAddress(input: {
  obec: string
  ulice?: string | null
  cislo: string
  psc?: string | null
}): Promise<EnrollmentResult<ValidaceAdresyVysledek>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const { data, error } = await supabase.rpc(
    'enrollment_validate_address',
    {
      p_obec: input.obec?.trim() ?? '',
      p_ulice: input.ulice?.trim() ?? '',
      p_cislo: input.cislo?.trim() ?? '',
      p_psc: input.psc?.trim() ?? '',
    }
  )

  if (error) {
    return { success: false, error: 'Ověření adresy selhalo. Zkuste to znovu.' }
  }

  return { success: true, data: data as ValidaceAdresyVysledek }
}

// ---------------------------------------------------------------------------
// 2b) Našeptávač předchozí školy (hledej_skolu, migrace 138)
// ---------------------------------------------------------------------------

export async function hledejSkolu(
  q: string,
  druh: SkolaDruh | null,
): Promise<EnrollmentResult<SkolaZRejstriku[]>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }
  if (q.trim().length < 2) return { success: true, data: [] }

  const { data, error } = await supabase.rpc('hledej_skolu', { p_q: q.trim(), p_druh: druh ?? undefined })
  if (error) return { success: false, error: 'Hledání školy selhalo. Zkuste to znovu.' }
  return { success: true, data: data ?? [] }
}

// ---------------------------------------------------------------------------
// 2c) Návrh spádové školy pro ověřenou adresu (spadova_skola, migrace 145)
// ---------------------------------------------------------------------------

export async function navrhniSpadovouSkolu(
  ruianKod: string,
): Promise<EnrollmentResult<SpadovaSkolaNavrh>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }
  return { success: true, data: await navrhSpadoveSkoly(supabase, ruianKod) }
}

// ---------------------------------------------------------------------------
// 3) Věková klasifikace (enrollment_classify_age, migrace 037)
// ---------------------------------------------------------------------------

export async function classifyEnrollmentAge(appId: string, input: {
  datum_narozeni: string
  melo_odklad: boolean
}): Promise<EnrollmentResult<VekovaKlasifikace>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const rokZapisu = await rokZapisuZadosti(supabase, appId)
  const skolniRokZacatek = `${rokZapisu}-09-01`

  const { data, error } = await supabase.rpc(
    'enrollment_classify_age',
    {
      p_datum_narozeni: input.datum_narozeni,
      p_melo_odklad: input.melo_odklad,
      p_rok_zapisu: rokZapisu,
      p_skolni_rok_zacatek: skolniRokZacatek,
    }
  )

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    return { success: false, error: 'Nepodařilo se vyhodnotit věk dítěte.' }
  }

  const row = data[0]
  return {
    success: true,
    data: {
      vekova_kategorie: row.vekova_kategorie,
      vyzaduje_ppp: row.vyzaduje_ppp,
      vyzaduje_lekare: row.vyzaduje_lekare,
      vyzaduje_specialistu: row.vyzaduje_specialistu,
      odklad_rezim: row.odklad_rezim,
    },
  }
}

// ---------------------------------------------------------------------------
// Pomocná: ověřit, že přihlášený je vlastníkem dané žádosti a že je
// žádost ještě editovatelná.
// ---------------------------------------------------------------------------

async function assertOwnerEditable(
  supabase: any,
  userId: string,
  appId: string
): Promise<{ ok: true; ownerGuardianId: string } | { ok: false; error: string }> {
  const { data: app } = await supabase
    .from('enrollment_applications')
    .select('id, stav')
    .eq('id', appId)
    .maybeSingle()

  if (!app) return { ok: false, error: 'Žádost nenalezena.' }

  const editovatelne = ['zalozena', 'ceka_na_spoluzastupce', 'dotaznik_rozpracovany']
  if (!editovatelne.includes(app.stav)) {
    return { ok: false, error: 'Žádost už byla odeslána a nelze ji upravovat.' }
  }

  const { data: owner } = await supabase
    .from('enrollment_guardians')
    .select('id')
    .eq('application_id', appId)
    .eq('auth_user_id', userId)
    .eq('role_v_zadosti', 'vlastnik')
    .maybeSingle()

  if (!owner) return { ok: false, error: 'K této žádosti nemáte oprávnění vlastníka.' }

  return { ok: true, ownerGuardianId: owner.id }
}

// ---------------------------------------------------------------------------
// 4) Uložení údajů o dítěti (+ automatická věková klasifikace)
// ---------------------------------------------------------------------------

export interface SaveDiteInput {
  dite_jmeno: string
  dite_prijmeni: string
  rodne_cislo?: string | null
  datum_narozeni: string
  misto_narozeni?: string | null
  statni_obcanstvi?: string | null
  pohlavi?: string | null
  zdravotni_pojistovna?: string | null
  lekar?: string | null
  melo_odklad: boolean
  zdravotni_omezeni?: string | null
  dalsi_informace?: string | null
  dosavadni_skola?: string | null
  specificke_potreby: EnrollmentSpecifickePotreby
  budouci_rocnik?: number | null
  // Přestup
  prestup_k_datu?: string | null
  soucasna_skola?: string | null
  soucasna_trida?: string | null
  individualni_vzdelavani?: boolean | null
  prestup_doporuceni_stav?: EnrollmentPrestupDoporuceni | null
  // Předchozí škola (migrace 139) — posílá jen krok, který ji obsahuje
  // (zápis: Zdraví a doplňující, přestup: Přestup). Název jde do
  // dosavadni_skola (zápis) / soucasna_skola (přestup).
  predchozi_skola?: PredchoziSkolaInput
}

export async function saveEnrollmentDite(
  appId: string,
  input: SaveDiteInput
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  if (!input.dite_jmeno?.trim() || !input.dite_prijmeni?.trim()) {
    return { success: false, error: 'Vyplňte jméno a příjmení dítěte.' }
  }
  if (!input.datum_narozeni) {
    return { success: false, error: 'Vyplňte datum narození dítěte.' }
  }

  // Rodné číslo je nepovinné (cizinec ho mít nemusí), ale vyplněné musí být
  // platné (MODULO11, platné datum) a odpovídat datu narození — jinak ho
  // po přijetí odmítne matrika MŠMT. Ukládá se jednotně „RRMMDD/XXXX".
  const rc = zkontrolujRodneCislo(input.rodne_cislo)
  if (rc.stav === 'neplatne') {
    return { success: false, error: `Rodné číslo není platné: ${rc.duvod}.` }
  }
  if (rc.stav === 'ok' && !rc.cizinec && rc.datumZRc !== input.datum_narozeni) {
    return { success: false, error: 'Rodné číslo neodpovídá datu narození dítěte — zkontrolujte obojí.' }
  }
  // Pohlaví je v RČ zakódované (u dívek měsíc +50) — nesoulad = překlep.
  if (rc.stav === 'ok' && input.pohlavi && pohlaviZRodnehoCisla(rc.rodc!) !== input.pohlavi) {
    return { success: false, error: 'Pohlaví neodpovídá rodnému číslu — zkontrolujte obojí.' }
  }

  // Věková klasifikace (uloží se spolu s daty)
  const rokZapisu = await rokZapisuZadosti(supabase, appId)
  const { data: klas } = await supabase.rpc('enrollment_classify_age', {
    p_datum_narozeni: input.datum_narozeni,
    p_melo_odklad: input.melo_odklad,
    p_rok_zapisu: rokZapisu,
    p_skolni_rok_zacatek: `${rokZapisu}-09-01`,
  })
  const k = Array.isArray(klas) && klas.length > 0 ? klas[0] : null

  let predchozi: Database['public']['Tables']['enrollment_applications']['Update'] = {}
  if (input.predchozi_skola) {
    const ps = await predchoziSkolaUpdate(supabase, appId, input.predchozi_skola)
    if (!ps.ok) return { success: false, error: ps.error }
    predchozi = ps.update
  }

  const { error } = await supabase
    .from('enrollment_applications')
    .update({
      dite_jmeno: input.dite_jmeno.trim(),
      dite_prijmeni: input.dite_prijmeni.trim(),
      rodne_cislo: rc.formatovane,
      datum_narozeni: input.datum_narozeni,
      misto_narozeni: input.misto_narozeni?.trim() || null,
      statni_obcanstvi: input.statni_obcanstvi?.trim() || null,
      pohlavi: input.pohlavi || null,
      zdravotni_pojistovna: input.zdravotni_pojistovna?.trim() || null,
      lekar: input.lekar?.trim() || null,
      melo_odklad: input.melo_odklad,
      zdravotni_omezeni: input.zdravotni_omezeni?.trim() || null,
      dalsi_informace: input.dalsi_informace?.trim() || null,
      ...(input.dosavadni_skola !== undefined ? { dosavadni_skola: input.dosavadni_skola?.trim() || null } : {}),
      specificke_potreby: input.specificke_potreby,
      budouci_rocnik: input.budouci_rocnik ?? null,
      prestup_k_datu: input.prestup_k_datu || null,
      ...(input.soucasna_skola !== undefined ? { soucasna_skola: input.soucasna_skola?.trim() || null } : {}),
      soucasna_trida: input.soucasna_trida?.trim() || null,
      individualni_vzdelavani: input.individualni_vzdelavani ?? null,
      prestup_doporuceni_stav: input.prestup_doporuceni_stav || null,
      ...predchozi,
      // Věková klasifikace
      ...(k
        ? {
            vekova_kategorie: k.vekova_kategorie,
            vyzaduje_ppp: k.vyzaduje_ppp,
            vyzaduje_lekare: k.vyzaduje_lekare,
            vyzaduje_specialistu: k.vyzaduje_specialistu,
            odklad_rezim: k.odklad_rezim,
          }
        : {}),
      // Rozpracováno → posun stavu (jen ze 'zalozena')
      ...(await maybeAdvanceToRozpracovany(supabase, appId)),
    })
    .eq('id', appId)

  if (error) {
    return { success: false, error: 'Uložení údajů o dítěti selhalo.' }
  }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// Posun 'zalozena' → 'dotaznik_rozpracovany' při prvním uložení dat.
async function maybeAdvanceToRozpracovany(supabase: any, appId: string) {
  const { data } = await supabase
    .from('enrollment_applications')
    .select('stav')
    .eq('id', appId)
    .maybeSingle()
  if (data?.stav === 'zalozena') {
    return { stav: 'dotaznik_rozpracovany' as const }
  }
  return {}
}

// ---------------------------------------------------------------------------
// Kontaktní adresa v žádosti může být ZAHRANIČNÍ (country != 'CZ') → bez RÚIAN.
// Trvalé bydliště zůstává vždy ČR (ruian_kod povinný).
// ---------------------------------------------------------------------------

type AdresaKontaktniInput = {
  obec: string
  ulice?: string | null
  cislo: string
  psc: string
  ruian_kod: string | null // null = zahraniční / neověřená
  country?: string          // ISO 3166-1 alpha-2, default 'CZ'
}

// „Vyplněná" kontaktní adresa = má obec + číslo + PSČ (ruian_kod jen u ČR).
function maKontaktni(k?: AdresaKontaktniInput | null): boolean {
  return !!(k && k.obec && k.cislo && k.psc)
}

// Kontaktní je uložitelná: cizina stačí bez RÚIAN, ČR musí mít ruian_kod.
function kontaktniValidni(k?: AdresaKontaktniInput | null): boolean {
  if (!maKontaktni(k)) return false
  return (k!.country ?? 'CZ') === 'CZ' ? !!k!.ruian_kod : true
}

// Sloupcové hodnoty kontaktní adresy (obecné; volající namapuje na svůj prefix).
function kontaktniColy(k: AdresaKontaktniInput | null | undefined, now: string) {
  const ma = maKontaktni(k)
  const cr = ma && (k!.country ?? 'CZ') === 'CZ'
  const ruian = cr ? (k!.ruian_kod ?? null) : null
  return {
    obec: ma ? k!.obec : null,
    ulice: ma ? (k!.ulice || null) : null,
    cislo: ma ? k!.cislo : null,
    psc: ma ? k!.psc : null,
    ruian_kod: ruian,
    validated_at: ruian ? now : null,
    country: ma ? (k!.country ?? 'CZ') : 'CZ',
  }
}

// ---------------------------------------------------------------------------
// 5) Uložení adresy dítěte (trvalé bydliště + volitelně kontaktní)
//    Trvalé = VALIDOVANÉ (ruian_kod + validated_at). Kontaktní může být zahraniční.
// ---------------------------------------------------------------------------

export interface SaveDiteAdresaInput {
  trvale: {
    obec: string
    ulice?: string | null
    cislo: string
    psc: string
    ruian_kod: string
  }
  bydli_jinde: boolean
  kontaktni?: AdresaKontaktniInput | null
  // Spádová škola (jen zápis, migrace 146) — podle trvalého bydliště.
  spadova?: SpadovaSkolaInput
}

export async function saveEnrollmentDiteAdresa(
  appId: string,
  input: SaveDiteAdresaInput
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  const t = input.trvale
  if (!t?.ruian_kod || !t?.obec || !t?.cislo || !t?.psc) {
    return { success: false, error: 'Trvalé bydliště dítěte musí být ověřené proti registru adres.' }
  }
  if (input.bydli_jinde && !kontaktniValidni(input.kontaktni)) {
    return { success: false, error: 'Kontaktní adresa musí být kompletní (v ČR ověřená v registru), nebo odškrtněte „dítě bydlí jinde".' }
  }

  let spadova: Database['public']['Tables']['enrollment_applications']['Update'] = {}
  if (input.spadova) {
    const sp = await spadovaSkolaUpdate(supabase, t.ruian_kod, input.spadova)
    if (!sp.ok) return { success: false, error: sp.error }
    spadova = sp.update
  }

  const now = new Date().toISOString()
  const kc = kontaktniColy(input.bydli_jinde ? input.kontaktni : null, now)
  const { error } = await supabase
    .from('enrollment_applications')
    .update({
      dite_trvale_bydliste_obec: t.obec,
      dite_trvale_bydliste_ulice: t.ulice || null,
      dite_trvale_bydliste_cislo: t.cislo,
      dite_trvale_bydliste_psc: t.psc,
      dite_trvale_bydliste_ruian_kod: t.ruian_kod,
      dite_trvale_bydliste_validated_at: now,
      dite_bydli_jinde: input.bydli_jinde,
      // Kontaktní adresa — kompletní (ČR ověřená / cizina bez RÚIAN), nebo vynulovaná
      dite_kontaktni_adresa_obec: kc.obec,
      dite_kontaktni_adresa_ulice: kc.ulice,
      dite_kontaktni_adresa_cislo: kc.cislo,
      dite_kontaktni_adresa_psc: kc.psc,
      dite_kontaktni_adresa_ruian_kod: kc.ruian_kod,
      dite_kontaktni_adresa_validated_at: kc.validated_at,
      dite_kontaktni_adresa_country: kc.country,
      ...spadova,
    })
    .eq('id', appId)

  if (error) {
    return { success: false, error: 'Uložení adresy dítěte selhalo.' }
  }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// ---------------------------------------------------------------------------
// 6) Uložení údajů vlastníka (jeho vlastní guardian řádek)
//    Adresa vlastníka — jen validovaná (RÚIAN), nebo žádná.
// ---------------------------------------------------------------------------

export interface SaveOwnerInput {
  first_name: string
  last_name: string
  telefon?: string | null
  pribuzensky_vztah?: string | null
  datova_schranka?: string | null
  adresa?: {
    obec: string
    ulice?: string | null
    cislo: string
    psc: string
    ruian_kod: string
  } | null
  adresaKontaktni?: AdresaKontaktniInput | null
}

export async function saveEnrollmentOwner(
  appId: string,
  input: SaveOwnerInput
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  if (!input.first_name?.trim() || !input.last_name?.trim()) {
    return { success: false, error: 'Vyplňte jméno a příjmení zákonného zástupce.' }
  }

  const now = new Date().toISOString()
  const maAdresu = !!input.adresa?.ruian_kod
  const kc = kontaktniColy(input.adresaKontaktni, now)

  const { error } = await supabase
    .from('enrollment_guardians')
    .update({
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      telefon: input.telefon?.trim() || null,
      pribuzensky_vztah: input.pribuzensky_vztah?.trim() || null,
      datova_schranka: input.datova_schranka?.trim() || null,
      address_obec: maAdresu ? input.adresa!.obec : null,
      address_ulice: maAdresu ? (input.adresa!.ulice || null) : null,
      address_cislo: maAdresu ? input.adresa!.cislo : null,
      address_psc: maAdresu ? input.adresa!.psc : null,
      address_ruian_kod: maAdresu ? input.adresa!.ruian_kod : null,
      address_validated_at: maAdresu ? now : null,
      address_kontaktni_obec: kc.obec,
      address_kontaktni_ulice: kc.ulice,
      address_kontaktni_cislo: kc.cislo,
      address_kontaktni_psc: kc.psc,
      address_kontaktni_ruian_kod: kc.ruian_kod,
      address_kontaktni_validated_at: kc.validated_at,
      address_kontaktni_country: kc.country,
    })
    .eq('id', guard.ownerGuardianId)

  if (error) {
    return { success: false, error: 'Uložení údajů zástupce selhalo.' }
  }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// ---------------------------------------------------------------------------
// 7) Pozvání druhého zástupce (RPC 042 + odeslání e-mailu přes Resend)
// ---------------------------------------------------------------------------

export async function inviteEnrollmentSecondGuardian(
  appId: string,
  input: { email: string; first_name?: string; last_name?: string; pribuzensky_vztah?: string }
): Promise<EnrollmentResult<{ guardianId: string; emailStatus: 'sent' | 'skipped' }>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  if (!input.email?.trim()) {
    return { success: false, error: 'Zadejte e-mail druhého zástupce.' }
  }

  const { data: guardianId, error } = await supabase.rpc(
    'enrollment_invite_second_guardian',
    {
      p_application_id: appId,
      p_email: input.email.trim().toLowerCase(),
      p_first_name: input.first_name?.trim() || undefined,
      p_last_name: input.last_name?.trim() || undefined,
      p_pribuzensky_vztah: input.pribuzensky_vztah?.trim() || undefined,
    }
  )

  if (error) {
    if (error.message?.includes('už u téhle žádosti použitý')) {
      return { success: false, error: 'Tento e-mail je u žádosti už použitý.' }
    }
    if (error.message?.includes('není vlastník')) {
      return { success: false, error: 'Pozvat dalšího zástupce může jen vlastník žádosti.' }
    }
    return { success: false, error: 'Pozvánku se nepodařilo vytvořit.' }
  }

  // Pozvaný zástupce ruší případné dřívější prohlášení, že ho pozvat nelze.
  await supabase
    .from('enrollment_applications')
    .update({ druhy_zastupce_duvod: null, druhy_zastupce_prohlaseno_at: null })
    .eq('id', appId)

  // Odeslání e-mailu (idempotentní; při selhání řádek zástupce zůstává)
  let emailStatus: 'sent' | 'skipped' = 'skipped'
  try {
    const res = await sendGuardianInvite(guardianId as string)
    emailStatus = res.status
  } catch (e) {
    console.error('[enrollment] pozvánka: e-mail se nepodařilo odeslat:', e)
    // Řádek existuje — vrátíme úspěch s poznámkou, odeslání lze zopakovat.
  }

  revalidatePath(`/zapis/${appId}`)
  return { success: true, data: { guardianId: guardianId as string, emailStatus } }
}

// Opakované odeslání pozvánky, která napoprvé neodešla.
export async function resendEnrollmentInvite(
  appId: string,
  guardianId: string,
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  const { data: g } = await supabase
    .from('enrollment_guardians')
    .select('id, stav, pozvanka_odeslana_at')
    .eq('id', guardianId)
    .eq('application_id', appId)
    .eq('role_v_zadosti', 'spoluzastupce')
    .maybeSingle()
  if (!g) return { success: false, error: 'Pozvaný zástupce nenalezen.' }

  if (!pozvankaOdesla(g)) {
    try {
      await sendGuardianInvite(g.id)
    } catch (e) {
      console.error('[enrollment] opakovaná pozvánka: e-mail se nepodařilo odeslat:', e)
      return { success: false, error: 'Pozvánku se nepodařilo odeslat. Zkontrolujte e-mail nebo to zkuste později.' }
    }
  }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// Prohlášení, proč druhého zástupce nelze pozvat (null = zrušit prohlášení).
export async function saveDruhyZastupceDuvod(
  appId: string,
  duvod: DruhyZastupceDuvod | null,
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }
  if (duvod !== null && !jeDruhyZastupceDuvod(duvod)) {
    return { success: false, error: 'Neplatný důvod.' }
  }

  const { error } = await supabase
    .from('enrollment_applications')
    .update({
      druhy_zastupce_duvod: duvod,
      druhy_zastupce_prohlaseno_at: duvod ? new Date().toISOString() : null,
    })
    .eq('id', appId)
  if (error) return { success: false, error: 'Prohlášení se nepodařilo uložit.' }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// ---------------------------------------------------------------------------
// 8) Odeslání žádosti — kontrola úplnosti + eSSL spis (přechod do k_rozhodnuti)
// ---------------------------------------------------------------------------

export async function submitEnrollmentApplication(
  appId: string
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  // Načíst žádost + vlastníka a ověřit úplnost povinných polí
  const { data: app } = await supabase
    .from('enrollment_applications')
    .select('*')
    .eq('id', appId)
    .maybeSingle()

  if (!app) return { success: false, error: 'Žádost nenalezena.' }

  const chybi: string[] = []
  if (!app.dite_jmeno?.trim() || !app.dite_prijmeni?.trim()) chybi.push('jméno dítěte')
  if (!app.datum_narozeni || app.datum_narozeni === '1970-01-01') chybi.push('datum narození')
  // RČ povinné u dítěte s českým občanstvím (to ho má vždy); cizinec ho mít
  // nemusí — škola mu případně přidělí dočasný kód (matrika MŠMT).
  if (!app.rodne_cislo?.trim() && jeCeskeObcanstvi(app.statni_obcanstvi)) {
    chybi.push('rodné číslo dítěte (u dítěte bez českého občanství vyplňte občanství)')
  } else if (app.rodne_cislo?.trim() && zkontrolujRodneCislo(app.rodne_cislo).stav !== 'ok') {
    // Rozpracovaná žádost uložená před zavedením kontroly RČ.
    chybi.push('platné rodné číslo dítěte')
  }
  if (!app.dite_trvale_bydliste_ruian_kod) chybi.push('ověřené trvalé bydliště dítěte')
  // Spádová škola (jen zápis) — adresát oznámení o přijetí; „nevím“ stačí.
  if (app.typ === 'zapis') {
    if (!app.spadova_skola_zdroj) chybi.push('spádovou školu (krok Adresa dítěte)')
    else if (app.spadova_skola_zdroj !== 'nevim' && !app.spadova_skola_izo) chybi.push('spádovou školu ze seznamu')
  }
  // Předchozí škola — matrika MŠMT vyžaduje IZOP u každého žáka (R2).
  const skolaPopis = app.typ === 'prestup' ? 'současnou školu' : 'mateřskou školu'
  const skolaNazev = app.typ === 'prestup' ? app.soucasna_skola : app.dosavadni_skola
  if (!app.predchozi_skola_volba) chybi.push(skolaPopis)
  else if (app.predchozi_skola_volba === 'rejstrik' && !app.predchozi_skola_izo) chybi.push(`${skolaPopis} ze seznamu`)
  else if (app.predchozi_skola_volba === 'zahranici' && !app.predchozi_skola_stat) chybi.push('stát zahraniční školy')
  else if (app.predchozi_skola_volba === 'nenalezeno' && !skolaNazev?.trim()) chybi.push(`název ${app.typ === 'prestup' ? 'současné školy' : 'mateřské školy'}`)
  if (app.vekova_kategorie === 'prilis_mlade' && !app.prilis_mlade_potvrzeno) {
    return { success: false, error: 'Dítě je pro tento školní rok příliš mladé. Kontaktujte prosím školu.' }
  }

  const { data: owner } = await supabase
    .from('enrollment_guardians')
    .select('first_name, last_name')
    .eq('id', guard.ownerGuardianId)
    .maybeSingle()

  if (!owner?.first_name?.trim() || !owner?.last_name?.trim()) {
    chybi.push('jméno zákonného zástupce')
  }

  if (chibiHasItems(chybi)) {
    return { success: false, error: `Před odesláním doplňte: ${chybi.join(', ')}.` }
  }

  // Druhý zástupce: odeslaná pozvánka, nebo prohlášení, proč ho pozvat nelze.
  if (!jeDruhyZastupceDuvod(app.druhy_zastupce_duvod)) {
    const { data: spoluzastupci } = await supabase
      .from('enrollment_guardians')
      .select('stav, pozvanka_odeslana_at')
      .eq('application_id', appId)
      .eq('role_v_zadosti', 'spoluzastupce')
    if (!(spoluzastupci ?? []).some(pozvankaOdesla)) {
      return { success: false, error: DRUHY_ZASTUPCE_CHYBI }
    }
  }

  // Založit eSSL spis + dokument žádosti; RPC nastaví stav na 'k_rozhodnuti'.
  const { error: esslErr } = await supabase.rpc('enrollment_essl_open_spis', {
    p_application_id: appId,
  })

  if (esslErr) {
    if (esslErr.message?.includes('ZAPIS_UZAVREN')) {
      return { success: false, error: 'Přihlášky k zápisu jsou už uzavřené, žádost nejde odeslat. Kontaktujte prosím školu.' }
    }
    return { success: false, error: 'Odeslání žádosti selhalo při zakládání spisu. Zkuste to znovu.' }
  }

  // Registrační číslo přidělil trigger při odeslání (migrace 213); rodič ho vidí
  // na stavové stránce, e-mail je navíc a jeho výpadek odeslání žádosti nesmí shodit.
  if (app.typ === 'zapis') {
    after(async () => {
      try {
        await posliRegistracniCislo(appId)
      } catch (e) {
        console.error('[zapis] e-mail s registračním číslem neodešel:', e)
      }
    })
  }

  // Discord notifikace škole (neblokující) — kanál Administrativa.
  // Bez DISCORD_ADMINISTRATIVA_WEBHOOK_URL spadne na výchozí webhook (Omluvenky).
  void notifyDiscordMessage({
    url: process.env.DISCORD_ADMINISTRATIVA_WEBHOOK_URL || undefined,
    embeds: [{
      title: `Nová žádost o ${app.typ === 'zapis' ? 'zápis' : 'přestup'}`,
      description: `${app.dite_jmeno} ${app.dite_prijmeni} (nar. ${app.datum_narozeni})`,
      color: 0x0f6e56,
      timestamp: new Date().toISOString(),
    }],
  }).catch(() => {})

  revalidatePath(`/zapis/${appId}`)
  revalidatePath(`/zapis/${appId}/stav`)
  return { success: true }
}

function chibiHasItems(arr: string[]): boolean {
  return arr.length > 0
}

// ---------------------------------------------------------------------------
// 9) Potvrzení prilis_mlade vlastníkem (explicitní vědomé potvrzení)
// ---------------------------------------------------------------------------

export async function confirmPrilisMlade(appId: string): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const guard = await assertOwnerEditable(supabase, user.id, appId)
  if (!guard.ok) return { success: false, error: guard.error }

  const { error } = await supabase
    .from('enrollment_applications')
    .update({ prilis_mlade_potvrzeno: true })
    .eq('id', appId)

  if (error) return { success: false, error: 'Potvrzení se nepodařilo uložit.' }

  revalidatePath(`/zapis/${appId}`)
  return { success: true }
}

// ---------------------------------------------------------------------------
// 10) Napojení a potvrzení druhého zástupce (join stránka /zapis/pripojit/[id])
// ---------------------------------------------------------------------------

// Bootstrap napojení (RPC 044) — voláno rovnou v server komponentě stránky
// /zapis/pripojit/[guardianId], stejný vzor jako get_or_link_guardian_self
// v app/portal/layout.tsx. Idempotentní; ověřuje shodu e-mailu na serveru.
export async function linkSecondGuardianSelf(
  guardianId: string
): Promise<EnrollmentResult<{ applicationId: string }>> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const { data, error } = await supabase.rpc(
    'enrollment_link_second_guardian',
    { p_guardian_id: guardianId }
  )

  if (error) {
    if (error.message?.includes('neodpovídá pozvánce')) {
      return {
        success: false,
        error: `Přihlášený e-mail (${user.email}) neodpovídá pozvánce. Přihlaste se prosím e-mailem, na který pozvánka přišla.`,
      }
    }
    if (error.message?.includes('napojena na jiný účet')) {
      return { success: false, error: 'Tato pozvánka už je použitá jiným účtem.' }
    }
    if (error.message?.includes('nenalezena')) {
      return { success: false, error: 'Pozvánka nebyla nalezena — zkontrolujte prosím odkaz z e-mailu.' }
    }
    return { success: false, error: 'Napojení k žádosti selhalo. Zkuste to znovu.' }
  }

  const row = Array.isArray(data) ? data[0] : data
  return { success: true, data: { applicationId: row.application_id as string } }
}

// Potvrzení žádosti druhým zástupcem — obyčejný UPDATE, RLS už v tuhle
// chvíli propouští (auth_user_id byl nastaven výše přes RPC 044).
type AdresaInput = { obec: string; ulice?: string | null; cislo: string; psc: string; ruian_kod: string }

export interface ConfirmSecondGuardianInput {
  adresa?: AdresaInput | null
  adresaKontaktni?: AdresaKontaktniInput | null
}

export async function confirmSecondGuardian(
  guardianId: string,
  input?: ConfirmSecondGuardianInput,
): Promise<EnrollmentResult> {
  const { supabase, user } = await requireUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const now = new Date().toISOString()
  const patch: Database['public']['Tables']['enrollment_guardians']['Update'] = {
    stav: 'potvrzeno',
    potvrzeno_at: now,
  }

  // Adresa druhého zástupce (§9 Q1) — vyplní se při potvrzení účasti.
  if (input) {
    const maAdresu = !!input.adresa?.ruian_kod
    const kc = kontaktniColy(input.adresaKontaktni, now)
    patch.address_obec = maAdresu ? input.adresa!.obec : null
    patch.address_ulice = maAdresu ? input.adresa!.ulice || null : null
    patch.address_cislo = maAdresu ? input.adresa!.cislo : null
    patch.address_psc = maAdresu ? input.adresa!.psc : null
    patch.address_ruian_kod = maAdresu ? input.adresa!.ruian_kod : null
    patch.address_validated_at = maAdresu ? now : null
    patch.address_kontaktni_obec = kc.obec
    patch.address_kontaktni_ulice = kc.ulice
    patch.address_kontaktni_cislo = kc.cislo
    patch.address_kontaktni_psc = kc.psc
    patch.address_kontaktni_ruian_kod = kc.ruian_kod
    patch.address_kontaktni_validated_at = kc.validated_at
    patch.address_kontaktni_country = kc.country
  }

  const { error } = await supabase
    .from('enrollment_guardians')
    .update(patch)
    .eq('id', guardianId)
    .eq('auth_user_id', user.id)

  if (error) return { success: false, error: 'Potvrzení se nepodařilo uložit. Zkuste to znovu.' }

  revalidatePath(`/zapis/pripojit/${guardianId}`)
  return { success: true }
}

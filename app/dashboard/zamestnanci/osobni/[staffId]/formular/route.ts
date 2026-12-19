// app/dashboard/zamestnanci/osobni/[staffId]/formular/route.ts
// PDF formulář pro mzdovou účetní z karty zaměstnance (staff_osobni_udaje,
// Zaměstnanci F1 N4) — po schválení nástupu i u stávajících zaměstnanců, kteří
// si údaje vyplnili v Můj profil. Guard: ředitel. Zapíše formular_vydan_at.

import { NextResponse } from 'next/server'
import { slozDotaznik } from '@/lib/zamestnanci/dotaznik'
import { renderFormularUcetniPdf } from '@/lib/zamestnanci/pdf/formular-ucetni'
import { pdfOdpoved, reditelProPdf } from '@/lib/zamestnanci/formular-pdf'

// react-pdf potřebuje Node runtime (ne edge).
export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ staffId: string }> }) {
  const { staffId } = await params
  const g = await reditelProPdf()
  if ('chyba' in g) return g.chyba
  const { supabase } = g

  const [{ data: s }, { data: o }, { data: nastaveni }] = await Promise.all([
    supabase.from('staff').select('first_name, last_name, email, employment_start').eq('id', staffId).maybeSingle(),
    supabase.from('staff_osobni_udaje')
      .select('birth_number, titul_pred, titul_za, datum_narozeni, pohlavi, rodne_prijmeni, misto_narozeni, statni_prislusnost, telefon, adresa_trvala, adresa_kontaktni, zdravotni_pojistovna, cislo_uctu, dotaznik, updated_at')
      .eq('staff_id', staffId)
      .maybeSingle(),
    supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle(),
  ])
  if (!s) return NextResponse.json({ error: 'Zaměstnanec nenalezen.' }, { status: 404 })
  if (!o) return NextResponse.json({ error: 'Zaměstnanec zatím nemá vyplněné osobní údaje.' }, { status: 409 })

  const d = slozDotaznik(o, s.first_name, s.last_name)
  let pdf: Buffer
  try {
    pdf = await renderFormularUcetniPdf({
      d,
      email: s.email,
      pozice: null,
      planovanyNastup: s.employment_start,
      odeslano: o.updated_at,
      prohlaseniMd: nastaveni?.prohlaseni_md ?? null,
      gdprMd: nastaveni?.gdpr_md ?? null,
      vytvoreno: new Date().toISOString(),
    })
  } catch (e) {
    console.error('[zamestnanci] render formuláře:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }

  const { error } = await supabase
    .from('staff_osobni_udaje')
    .update({ formular_vydan_at: new Date().toISOString() })
    .eq('staff_id', staffId)
  if (error) console.error('[zamestnanci] formular_vydan_at:', error.message)

  return pdfOdpoved(pdf, s.last_name, s.first_name)
}

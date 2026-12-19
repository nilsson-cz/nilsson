// app/dashboard/zamestnanci/nastup/[id]/formular/route.ts
// PDF formulář pro mzdovou účetní z dotazníku nástupu (TRD Zaměstnanci F1 §9).
// Guard: ředitel. Po schválení přesměruje na formulář z karty zaměstnance
// (/dashboard/zamestnanci/osobni/[staffId]/formular) — tam jsou i pozdější
// úpravy z Můj profil (N4).

import { NextResponse } from 'next/server'
import { normalizujDotaznik } from '@/lib/zamestnanci/dotaznik'
import { renderFormularUcetniPdf } from '@/lib/zamestnanci/pdf/formular-ucetni'
import { pdfOdpoved, reditelProPdf } from '@/lib/zamestnanci/formular-pdf'

// react-pdf potřebuje Node runtime (ne edge).
export const runtime = 'nodejs'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const g = await reditelProPdf()
  if ('chyba' in g) return g.chyba
  const { supabase } = g

  const { data: n } = await supabase
    .from('zamestnanec_nastup')
    .select('id, email, stav, data, pozice_popis, planovany_nastup, odeslano_at, staff_id')
    .eq('id', id)
    .maybeSingle()
  if (!n) return NextResponse.json({ error: 'Nástup nenalezen.' }, { status: 404 })
  if (n.stav === 'schvalen' && n.staff_id) {
    return NextResponse.redirect(new URL(`/dashboard/zamestnanci/osobni/${n.staff_id}/formular`, req.url))
  }
  if (n.stav !== 'odeslan') {
    return NextResponse.json({ error: 'Formulář jde vytisknout až z odeslaného dotazníku.' }, { status: 409 })
  }

  const { data: nastaveni } = await supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle()
  const d = normalizujDotaznik(n.data)
  try {
    const pdf = await renderFormularUcetniPdf({
      d,
      email: n.email,
      pozice: n.pozice_popis,
      planovanyNastup: n.planovany_nastup,
      odeslano: n.odeslano_at,
      prohlaseniMd: nastaveni?.prohlaseni_md ?? null,
      gdprMd: nastaveni?.gdpr_md ?? null,
      vytvoreno: new Date().toISOString(),
    })
    return pdfOdpoved(pdf, d.identita.prijmeni, d.identita.jmeno)
  } catch (e) {
    console.error('[zamestnanci] render formuláře:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }
}

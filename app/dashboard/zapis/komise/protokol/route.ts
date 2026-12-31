// Souhrnný protokol komise (PDF). Jen ředitel, jen uzavřený protokol.
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { vysledky } from '@/lib/enrollment/komise'
import { pdfSoubor } from '@/lib/enrollment/pdf/odpoved'
import { renderProtokolPdf } from '@/lib/enrollment/pdf/protokol'
import { NAVRH_LABELS } from '@/lib/enrollment/rozhodnuti'
import { STAV_LABELS } from '@/lib/enrollment/types'

export const runtime = 'nodejs'

export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })

  const rok = aktualniRokZapisu()
  const { rizeni, vsichni, podklady } = await nactiHodnoceni(rok)
  if (!rizeni.protokolAt) return NextResponse.json({ error: 'Protokol ještě není uzavřený.' }, { status: 409 })

  const hodnocene = new Set(podklady.uchazeci.map((u) => u.id))
  const pdf = await renderProtokolPdf({
    rok, podklady,
    vysledky: vysledky(podklady),
    kapacita: rizeni.kapacita,
    terminZapisu: rizeni.terminZapisu,
    protokolAt: rizeni.protokolAt,
    losovanoAt: rizeni.losovanoAt,
    losPritomni: rizeni.losPritomni,
    mimo: vsichni.filter((u) => !hodnocene.has(u.id)).map((u) => ({
      cislo: u.cislo, jmeno: u.jmeno,
      duvod: (u.navrh && u.navrh in NAVRH_LABELS
        ? NAVRH_LABELS[u.navrh as keyof typeof NAVRH_LABELS] : STAV_LABELS[u.stav]).toLowerCase(),
    })),
  })
  return pdfSoubor(pdf, `protokol_zapis_${rok}.pdf`)
}

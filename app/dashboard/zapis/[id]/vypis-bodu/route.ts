// Výpis bodů jednoho dítěte do spisu a k nahlížení (PDF). Jména členů komise
// ani jiných dětí v něm nejsou.
import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { vysledky } from '@/lib/enrollment/komise'
import { pdfSoubor } from '@/lib/enrollment/pdf/odpoved'
import { renderVypisPdf } from '@/lib/enrollment/pdf/protokol'

export const runtime = 'nodejs'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })

  const rok = aktualniRokZapisu()
  const { rizeni, podklady } = await nactiHodnoceni(rok)
  if (!rizeni.protokolAt) return NextResponse.json({ error: 'Protokol ještě není uzavřený.' }, { status: 409 })
  const v = vysledky(podklady)
  const vysledek = v.find((r) => r.uchazec.id === id)
  if (!vysledek?.prumery) return NextResponse.json({ error: 'Dítě nemá body.' }, { status: 404 })

  const pdf = await renderVypisPdf({
    rok, vysledek,
    hodnoceno: v.length,
    kapacita: rizeni.kapacita,
    protokolAt: rizeni.protokolAt,
    clenove: podklady.clenove.filter((c) => c.hodnoti).flatMap((c) => {
      const b = podklady.body.find((x) => x.clenId === c.id && x.uchazecId === id)
      return b ? [{ body: b.body }] : []
    }),
  })
  return pdfSoubor(pdf, `vypis_bodu_${vysledek.uchazec.cislo}.pdf`)
}

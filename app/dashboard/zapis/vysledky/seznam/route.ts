// Hromadné rozhodnutí se seznamem registračních čísel (PDF). ?vse=1 = i nepřijatí.
// Vychází z rozhodnutí vydaných při zveřejnění, ne z dnešního stavu žádostí:
// pozdější autoremedura nebo náhradník zveřejněný dokument měnit nesmí.
import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { pdfSoubor } from '@/lib/enrollment/pdf/odpoved'
import { renderSeznamPdf } from '@/lib/enrollment/pdf/protokol'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })

  const rok = aktualniRokZapisu()
  const { rizeni, vsichni } = await nactiHodnoceni(rok)
  if (!rizeni.zverejnenoAt || !rizeni.dokumentId) {
    return NextResponse.json({ error: 'Výsledky ještě nejsou zveřejněné.' }, { status: 409 })
  }
  const { data: dokument, error } = await supabase.from('dokumenty')
    .select('cislo_jednaci').eq('id', rizeni.dokumentId).maybeSingle()
  if (error) return NextResponse.json({ error: 'Načtení čísla jednacího selhalo.' }, { status: 500 })

  // Návrhy jsou od zveřejnění zamčené, odpovídají tedy vydaným rozhodnutím.
  const cisla = (navrhy: string[]) => vsichni.filter((u) => u.navrh && navrhy.includes(u.navrh)).map((u) => u.cislo)
  const vse = request.nextUrl.searchParams.get('vse') === '1'
  const pdf = await renderSeznamPdf({
    rok,
    cisloJednaci: dokument?.cislo_jednaci ?? null,
    zverejnenoAt: rizeni.zverejnenoAt,
    prijata: cisla(['prijat']),
    neprijata: vse ? cisla(['nepryjat_kapacita', 'nepryjat_jiny_duvod']) : null,
  })
  return pdfSoubor(pdf, `seznam_${vse ? 'vysledky' : 'prijati'}_${rok}.pdf`)
}

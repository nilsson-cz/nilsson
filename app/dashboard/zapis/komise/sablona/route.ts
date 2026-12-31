// Předloha tabulky pro člena komise: číslo, jméno a šest prázdných oblastí.
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { OBLASTI } from '@/lib/enrollment/komise'

export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })

  const rok = aktualniRokZapisu()
  const { podklady } = await nactiHodnoceni(rok)
  // Jméno píše rodič: apostrof brání tomu, aby ho tabulka vyhodnotila jako vzorec.
  const bunka = (t: string) => `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`
  const radky = [
    ['Registrační číslo', 'Dítě', ...OBLASTI.map((o) => `${o.nazev} (0–${o.max})`)],
    ...podklady.uchazeci.map((u) => [u.cislo, u.jmeno, ...OBLASTI.map(() => '')]),
  ]
  return new NextResponse('\uFEFF' + radky.map((r) => r.map(bunka).join(',')).join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="komise_${rok}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}

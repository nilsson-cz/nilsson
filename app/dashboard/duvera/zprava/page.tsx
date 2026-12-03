import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { dnesPraha, jeMetodik, jeReditel } from '@/lib/duvera/data'
import { jeMesic, nazevMesice, predchoziMesic } from '@/lib/duvera/mesicni-zprava'
import { vypocitejZpravu, zverejneneZpravy } from '@/lib/duvera/zprava-data'
import { ZpravaObsah } from '@/app/duvera/zpravy/ZpravaObsah'
import { ZpravaForm } from './ZpravaForm'

// Měsíční zpráva schránky důvěry (metodika „Nevypusť duši", krok 7, příloha 4).
// Metodik nebo ředitel ji zkontroluje, doplní komentář a zveřejní na /duvera/zpravy.

export const metadata = { title: 'Měsíční zpráva | Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

const VYCHOZI_KOMENTAR =
  'Každou zprávu si přečetl ten, komu byla určena, a ještě jeden člověk ze školy. ' +
  'Pisatelům jsme odpověděli v konverzaci (pod jejich kódem), papírové lístky řeší metodik prevence.'

export default async function ZpravaPage({ searchParams }: { searchParams: Promise<{ mesic?: string }> }) {
  const { mesic: mesicParam } = await searchParams
  const ja = await requireDuveraOvereni('/dashboard/duvera/zprava')
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) notFound()

  const dnes = dnesPraha()
  const mesice: string[] = []
  for (let m = dnes.slice(0, 8) + '01', i = 0; i < 12; i++, m = predchoziMesic(m)) mesice.push(m)
  const mesic = jeMesic(mesicParam) && mesice.includes(mesicParam) ? mesicParam : predchoziMesic(dnes)

  const [data, zverejnene] = await Promise.all([vypocitejZpravu(admin, mesic), zverejneneZpravy(admin, 24)])
  const ulozena = zverejnene.find((z) => z.mesic === mesic) ?? null

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <Link href="/dashboard/duvera" className="text-sm text-gray-500 hover:underline">← Schránka důvěry</Link>
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Měsíční zpráva</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-stone-400">
          Metodika doporučuje každý měsíc zveřejnit, kolik podnětů přišlo, čeho se týkaly a jak se řeší — i když
          byla schránka prázdná. Zpráva obsahuje jen souhrnná čísla ze všech podnětů; témata s méně než 3 podněty
          se sečtou dohromady. Zveřejní se na{' '}
          <a href="/duvera/zpravy" target="_blank" rel="noopener" className="text-violet-700 hover:underline dark:text-violet-400">/duvera/zpravy</a>
          {' '}a jde vytisknout k fyzické schránce.
        </p>
      </div>

      <nav className="flex flex-wrap gap-1.5 text-sm">
        {mesice.map((m) => {
          const zver = zverejnene.some((z) => z.mesic === m)
          return (
            <Link
              key={m}
              href={`/dashboard/duvera/zprava?mesic=${m}`}
              className={`rounded-full border px-2.5 py-0.5 ${m === mesic ? 'border-violet-600 bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-300' : 'border-gray-300 text-gray-600 dark:border-stone-600 dark:text-stone-400'}`}
            >
              {nazevMesice(m)}{zver ? ' ✓' : ''}
            </Link>
          )
        })}
      </nav>

      <section className="rounded-xl border border-gray-200 bg-white p-5 text-gray-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100">
        <p className="mb-3 text-xs text-gray-500">
          {ulozena
            ? 'Náhled s aktuálními čísly. Zveřejněná verze se aktualizuje až dalším zveřejněním.'
            : 'Náhled — zatím nezveřejněno.'}
          {mesic === dnes.slice(0, 8) + '01' ? ' Měsíc ještě neskončil.' : ''}
        </p>
        <ZpravaObsah data={data} komentar={null} />
      </section>

      <ZpravaForm
        mesic={mesic}
        vychoziKomentar={ulozena ? (ulozena.komentar ?? '') : VYCHOZI_KOMENTAR}
        zverejneno={ulozena?.zverejneno ?? null}
      />
    </div>
  )
}

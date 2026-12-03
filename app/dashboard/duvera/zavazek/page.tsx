import Link from 'next/link'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { ZAVAZEK_BODY, potvrzeniZavazku } from '@/lib/duvera/zavazek'
import { datumPraha } from '@/lib/duvera/lhuty'
import { ZavazekForm } from './ZavazekForm'

// Závazek mlčenlivosti čtenáře (metodika „Nevypusť duši", příloha 3; migrace 191).
// Bez potvrzení se čtenář do schránky nedostane (requireDuveraOvereni přesměruje sem).

export const metadata = { title: 'Závazek mlčenlivosti | Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

function cs(iso: string): string {
  const [r, m, d] = datumPraha(iso).split('-')
  return `${Number(d)}. ${Number(m)}. ${r}`
}

export default async function ZavazekPage({ searchParams }: { searchParams: Promise<{ zpet?: string }> }) {
  const { zpet } = await searchParams
  const cil = zpet && zpet.startsWith('/dashboard/duvera') && !zpet.startsWith('//') && !zpet.startsWith('/dashboard/duvera/zavazek')
    ? zpet
    : '/dashboard/duvera'
  const ja = await requireDuveraOvereni(`/dashboard/duvera/zavazek?zpet=${encodeURIComponent(cil)}`, { bezZavazku: true })
  const potvrzeno = (await potvrzeniZavazku(createSupabaseAdmin(), [ja.staffId])).get(ja.staffId) ?? null

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-6">
      {potvrzeno && <Link href="/dashboard/duvera" className="text-sm text-gray-500 hover:underline">← Schránka důvěry</Link>}
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Závazek mlčenlivosti</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-stone-400">
          {potvrzeno
            ? `Potvrdil(a) jste ${cs(potvrzeno)}.`
            : 'Než otevřete první podnět, potvrďte prosím, že se budete řídit těmito pravidly.'}
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 text-sm leading-relaxed text-gray-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
        <p>Jako osoba pověřená čtením a řešením podnětů ze schránky důvěry se zavazuji:</p>
        <ol className="list-decimal space-y-2 pl-5">
          {ZAVAZEK_BODY.map((b) => <li key={b}>{b}</li>)}
        </ol>
      </section>

      {!potvrzeno && <ZavazekForm cil={cil} />}

      <p className="text-sm text-gray-500 dark:text-stone-400">
        Škola může chtít závazek i na papíře:{' '}
        <a href="/dashboard/duvera/zavazek/pdf" target="_blank" rel="noopener" className="text-violet-700 hover:underline dark:text-violet-400">
          PDF k podpisu
        </a>
        .
      </p>
    </div>
  )
}

import Link from 'next/link'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { jeMetodik, jeReditel } from '@/lib/duvera/data'
import { mojePodnety, STAV_LABEL, TEMA_LABEL, TYP_LABEL } from '@/lib/duvera/ctenar-data'
import { OdhlasitSchranku } from './OdhlasitSchranku'

// Seznam podnětů, kde jsem čtenářem (TRD §7.2). RLS: vyloučený ani nečtenář nic nevidí.

export const metadata = { title: 'Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

function datum(iso: string): string {
  return new Date(iso).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric' })
}

export default async function DuveraSeznamPage() {
  const ja = await requireDuveraOvereni('/dashboard/duvera')
  const admin = createSupabaseAdmin()
  const [podnety, metodik, reditel] = await Promise.all([
    mojePodnety(),
    jeMetodik(admin, ja.staffId),
    jeReditel(admin, ja.staffId),
  ])

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Schránka důvěry</h1>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-stone-400">
            Podněty, které můžete číst. Odpovídejte prosím do 2 školních dnů.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {metodik && (
            <Link href="/dashboard/duvera/papir" className="rounded-lg border border-violet-300 px-3 py-1.5 text-sm text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950">
              📄 Papírová schránka
            </Link>
          )}
          {(metodik || reditel) && (
            <a href="/dashboard/duvera/plakat" target="_blank" rel="noopener" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800">
              Plakát s QR (PDF)
            </a>
          )}
          {(metodik || reditel) && (
            <Link href="/dashboard/duvera/zprava" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800">
              Měsíční zpráva
            </Link>
          )}
          {reditel && (
            <Link href="/dashboard/duvera/prehled" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800">
              Přehled a nastavení
            </Link>
          )}
          <OdhlasitSchranku />
        </div>
      </div>

      {podnety.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500 dark:border-stone-700">
          Zatím tu žádný podnět není.
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-stone-800 dark:border-stone-700 dark:bg-stone-900">
          {podnety.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/duvera/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-gray-50 dark:hover:bg-stone-800/50">
                <span className="w-24 text-sm text-gray-500">{datum(p.prijato)}</span>
                <span className="text-sm text-gray-900 dark:text-stone-100">
                  {p.zdroj === 'papir' ? '📄 papír' : '💬 web'} · {TYP_LABEL[p.typ] ?? p.typ}
                  {p.trida ? ` · ${p.trida}` : ''}
                </span>
                <span className="text-sm text-gray-500">{p.tema ? TEMA_LABEL[p.tema] : 'bez tématu'}</span>
                <span className="ml-auto flex items-center gap-2">
                  {p.cekaNaSkolu && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      čeká na odpověď
                    </span>
                  )}
                  {p.dlouhoBezAktivity && !p.cekaNaSkolu && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-stone-800 dark:text-stone-400">
                      90+ dní bez aktivity — zvažte uzavření
                    </span>
                  )}
                  {p.pisatelNavrhUzavrit && p.stav !== 'uzavreno' && (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                      pisatel: vyřešeno
                    </span>
                  )}
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-stone-800 dark:text-stone-300">
                    {p.vyrazeno ? 'Vyřazeno' : STAV_LABEL[p.stav]}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

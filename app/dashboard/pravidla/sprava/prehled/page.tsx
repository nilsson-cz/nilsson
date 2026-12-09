/**
 * app/dashboard/pravidla/sprava/prehled/page.tsx
 * Přehled seznámení zaměstnanci × dokumenty (PRD D21) s filtrem kategorie/role
 * a exportem CSV/PDF.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reditel } from '@/lib/pravidla/auth'
import { STAV_TEXT, filtrQuery, parseFiltr, sestavMatici } from '@/lib/pravidla/matice'
import { ROLE_VOLBY } from '@/lib/pravidla/vstup'

export const metadata = { title: 'Přehled seznámení — Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

const BARVA: Record<string, string> = {
  potvrzeno: 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
  ceka: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  po_lhute: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  netyka: 'text-gray-300 dark:text-stone-600',
}
const ZNAK: Record<string, string> = { potvrzeno: '✓', ceka: '○', po_lhute: '×', netyka: '–' }

export default async function PrehledPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const ja = await reditel()
  if (!ja) notFound()
  const filtr = parseFiltr(await searchParams)
  const m = await sestavMatici(ja, filtr)
  const q = filtrQuery(filtr)
  const select =
    'rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100'

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
      <div>
        <Link href="/dashboard/pravidla/sprava" className="text-sm text-gray-500 hover:underline">
          ← Pravidla a postupy — správa
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-stone-100">Přehled seznámení</h1>
        <p className="text-sm text-gray-500">
          Aktivní zaměstnanci s účtem × nejnovější verze platných dokumentů. Potvrzeno {m.souhrn.potvrzeno} z {m.souhrn.tyka}
          {m.souhrn.ceka > 0 && ` · čeká ${m.souhrn.ceka}`}
          {m.souhrn.poLhute > 0 && <span className="text-red-600"> · po lhůtě {m.souhrn.poLhute}</span>}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap items-end gap-2" method="get">
          <label className="text-xs text-gray-500">
            Kategorie
            <select name="kategorie" defaultValue={filtr.kategorie ?? ''} className={`${select} mt-0.5 block`}>
              <option value="">všechny</option>
              {m.kategorie.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nazev}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-gray-500">
            Role
            <select name="role" defaultValue={filtr.role ?? ''} className={`${select} mt-0.5 block`}>
              <option value="">všechny</option>
              {ROLE_VOLBY.map((r) => (
                <option key={r.kod} value={r.kod}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-stone-600 dark:hover:bg-stone-800">
            Filtrovat
          </button>
        </form>
        <div className="ml-auto flex gap-2">
          <a href={`/api/pravidla/prehled/csv${q}`} className="rounded-lg border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400">
            CSV
          </a>
          <a href="/api/pravidla/prehled/csv-rodice" className="rounded-lg border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400">
            CSV rodičů
          </a>
          <a href={`/api/pravidla/prehled/pdf${q}`} className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700">
            PDF
          </a>
        </div>
      </div>

      {m.dokumenty.length === 0 || m.radky.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
          {m.dokumenty.length === 0 ? 'Žádné dokumenty pro tento filtr.' : 'Žádní zaměstnanci pro tento filtr.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900">
          <table className="text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 dark:bg-stone-800">
              <tr>
                <th className="sticky left-0 z-10 bg-gray-50 px-3 py-2 text-left dark:bg-stone-800">Zaměstnanec</th>
                {m.dokumenty.map((d) => (
                  <th key={d.id} className="min-w-28 px-2 py-2 text-left align-bottom font-medium">
                    <Link href={`/dashboard/pravidla/sprava/${d.id}`} className="hover:underline" title={d.kategorie}>
                      {d.nazev}
                    </Link>
                    <span className="block font-normal text-gray-400">v. {d.verze}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
              {m.radky.map((r) => (
                <tr key={r.staffId}>
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-1.5 dark:bg-stone-900">
                    <span className="text-gray-900 dark:text-stone-100">{r.jmeno}</span>
                    <span className="ml-2 text-xs text-gray-500">{r.funkce}</span>
                  </td>
                  {r.bunky.map((b, i) => (
                    <td
                      key={m.dokumenty[i].id}
                      className={`whitespace-nowrap px-2 py-1.5 text-xs ${BARVA[b.stav] ?? ''}`}
                      title={STAV_TEXT[b.stav]}
                    >
                      {ZNAK[b.stav]} {b.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-500">
        ✓ potvrzeno (datum) · ○ čeká, v lhůtě · × po lhůtě · – netýká se. Lidé bez účtu v Nilssonu (papírová potvrzení) jsou
        v Záznamu o seznámení u jednotlivé verze.
      </p>
    </div>
  )
}

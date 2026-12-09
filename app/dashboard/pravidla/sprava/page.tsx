/**
 * app/dashboard/pravidla/sprava/page.tsx
 * Ředitelská správa Pravidel a postupů — dokumenty po kategoriích (PRD §5.3, TRD §9.2).
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reditel } from '@/lib/pravidla/auth'
import { souhrnPodleDokumentu, ucinnaABudouci, verzeTxt, type StavRadek, type VerzeRadek } from '@/lib/pravidla/data'
import { datumCz } from '@/lib/pravidla/vstup'
import { dnesPraha } from '@/lib/role'
import { KategorieEditor } from './_components/KategorieEditor'

export const metadata = { title: 'Pravidla a postupy — správa | Nilsson' }
export const dynamic = 'force-dynamic'

export default async function PravidlaSpravaPage() {
  const ja = await reditel()
  if (!ja) notFound()
  const dnes = dnesPraha()

  const [kat, dok, ver, stav] = await Promise.all([
    ja.supabase.from('pravidla_kategorie').select('id, nazev, poradi').order('poradi').order('nazev'),
    ja.supabase.from('pravidla_dokument').select('id, kategorie_id, nazev, datum_revize, zruseno_k').order('nazev'),
    ja.supabase
      .from('pravidla_verze')
      .select('id, dokument_id, major, minor, platnost_od, zverejnit_web, zamceno_at, nahrano_at, kod'),
    ja.supabase.rpc('pravidla_stav', {}),
  ])

  if (kat.error) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Modul není připravený v databázi (migrace 195): {kat.error.message}
        </p>
      </div>
    )
  }

  const kategorie = kat.data ?? []
  const dokumenty = dok.data ?? []
  const verze: VerzeRadek[] = ver.data ?? []
  const souhrn = souhrnPodleDokumentu((stav.data ?? []) as StavRadek[])
  const verzePodleDok = new Map<string, VerzeRadek[]>()
  for (const v of verze) verzePodleDok.set(v.dokument_id, [...(verzePodleDok.get(v.dokument_id) ?? []), v])

  const zive = dokumenty.filter((d) => !d.zruseno_k || d.zruseno_k > dnes)
  const zrusene = dokumenty.filter((d) => d.zruseno_k && d.zruseno_k <= dnes)

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Pravidla a postupy</h1>
          <p className="text-sm text-gray-500">
            Verze vnitřních řádů a postupů s QR ověřením a evidencí seznámení zaměstnanců.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/pravidla/sprava/prehled"
            className="rounded-lg border border-teal-600 px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400"
          >
            Přehled seznámení
          </Link>
          <Link
            href="/dashboard/pravidla/sprava/novy"
            className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            + Nový dokument
          </Link>
        </div>
      </div>

      {kategorie.map((k) => {
        const vKat = zive.filter((d) => d.kategorie_id === k.id)
        if (!vKat.length) return null
        return (
          <section key={k.id} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{k.nazev}</h2>
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs text-gray-500 dark:bg-stone-800">
                  <tr>
                    <th className="px-3 py-2">Dokument</th>
                    <th className="px-3 py-2">Platná verze</th>
                    <th className="px-3 py-2">Připravená</th>
                    <th className="px-3 py-2">Seznámeno</th>
                    <th className="px-3 py-2">Revize</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
                  {vKat.map((d) => {
                    const { ucinna, budouci } = ucinnaABudouci(verzePodleDok.get(d.id) ?? [], dnes)
                    const s = souhrn.get(d.id)
                    const revizePo = d.datum_revize && d.datum_revize <= dnes
                    return (
                      <tr key={d.id}>
                        <td className="px-3 py-2">
                          <Link href={`/dashboard/pravidla/sprava/${d.id}`} className="font-medium text-teal-700 hover:underline dark:text-teal-400">
                            {d.nazev}
                          </Link>
                          {d.zruseno_k && <span className="ml-2 text-xs text-red-600">ruší se k {datumCz(d.zruseno_k)}</span>}
                        </td>
                        <td className="px-3 py-2">
                          {ucinna ? (
                            <>
                              {verzeTxt(ucinna)} <span className="text-gray-400">od {datumCz(ucinna.platnost_od)}</span>
                            </>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {budouci ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              {verzeTxt(budouci)} od {datumCz(budouci.platnost_od)}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {s ? (
                            <>
                              {s.potvrzeno} / {s.tyka}
                              {s.poLhute > 0 && <span className="ml-1 text-xs text-red-600">({s.poLhute} po lhůtě)</span>}
                            </>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className={`px-3 py-2 ${revizePo ? 'font-medium text-red-600' : 'text-gray-500'}`}>
                          {datumCz(d.datum_revize)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}

      {zive.length === 0 && (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
          Zatím tu nejsou žádné dokumenty. Začněte tlačítkem „Nový dokument“.
        </p>
      )}

      {zrusene.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">Zrušené</h2>
          <ul className="space-y-1 text-sm text-gray-500">
            {zrusene.map((d) => (
              <li key={d.id}>
                <Link href={`/dashboard/pravidla/sprava/${d.id}`} className="hover:underline">
                  {d.nazev}
                </Link>{' '}
                — zrušeno k {datumCz(d.zruseno_k)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
        <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-stone-300">Kategorie</summary>
        <div className="mt-3">
          <KategorieEditor
            kategorie={kategorie.map((k) => ({ ...k, pocet: dokumenty.filter((d) => d.kategorie_id === k.id).length }))}
          />
        </div>
      </details>
    </div>
  )
}

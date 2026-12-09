/**
 * app/dashboard/pravidla/page.tsx
 * Pravidla a postupy pro zaměstnance (PRD §5.2, TRD §9.1): co mám potvrdit
 * a všechny platné dokumenty po kategoriích.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { zamestnanec } from '@/lib/pravidla/auth'
import { ucinnaABudouci, verzeTxt, type VerzeRadek } from '@/lib/pravidla/data'
import { datumCz } from '@/lib/pravidla/vstup'
import { dnesPraha } from '@/lib/role'

export const metadata = { title: 'Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

function Stitek({ stav, lhuta, potvrzeno }: { stav: string; lhuta: string | null; potvrzeno: string | null }) {
  if (stav === 'potvrzeno')
    return <span className="text-xs text-teal-700 dark:text-teal-400">✓ potvrzeno {datumCz(potvrzeno)}</span>
  if (stav === 'po_lhute')
    return <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">po lhůtě ({datumCz(lhuta)})</span>
  if (stav === 'ceka')
    return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">potvrdit do {datumCz(lhuta)}</span>
  return null
}

export default async function PravidlaPage() {
  const ja = await zamestnanec()
  if (!ja) notFound()
  const dnes = dnesPraha()

  const [kat, dok, ver, stav] = await Promise.all([
    ja.supabase.from('pravidla_kategorie').select('id, nazev').order('poradi').order('nazev'),
    ja.supabase.from('pravidla_dokument').select('id, kategorie_id, nazev, popis, zruseno_k').order('nazev'),
    ja.supabase
      .from('pravidla_verze')
      .select('id, dokument_id, major, minor, platnost_od, zverejnit_web, zamceno_at, nahrano_at, kod, priorita'),
    ja.supabase.rpc('pravidla_stav', { p_staff_id: ja.staffId }),
  ])

  const dokumenty = (dok.data ?? []).filter((d) => !d.zruseno_k || d.zruseno_k > dnes)
  const verze: (VerzeRadek & { priorita: boolean })[] = ver.data ?? []
  const stavPodleDok = new Map((stav.data ?? []).map((r) => [r.dokument_id, r]))
  const verzePodleDok = new Map<string, typeof verze>()
  for (const v of verze) verzePodleDok.set(v.dokument_id, [...(verzePodleDok.get(v.dokument_id) ?? []), v])
  const dokPodleId = new Map(dokumenty.map((d) => [d.id, d]))

  const kPotvrzeni = [...stavPodleDok.values()]
    .filter((r) => (r.stav === 'ceka' || r.stav === 'po_lhute') && dokPodleId.has(r.dokument_id))
    .map((r) => ({ r, d: dokPodleId.get(r.dokument_id)!, prio: verze.find((v) => v.id === r.verze_id)?.priorita ?? false }))
    .sort((a, b) => Number(b.prio) - Number(a.prio) || (a.r.lhuta_do ?? '').localeCompare(b.r.lhuta_do ?? ''))

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Pravidla a postupy</h1>
          <p className="text-sm text-gray-500">Platné vnitřní řády a postupy školy. Novou verzi si přečtěte a potvrďte seznámení.</p>
        </div>
        {ja.reditel && (
          <Link href="/dashboard/pravidla/sprava" className="text-sm text-teal-700 hover:underline dark:text-teal-400">
            Správa →
          </Link>
        )}
      </div>

      {kPotvrzeni.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-700">K potvrzení ({kPotvrzeni.length})</h2>
          <ul className="divide-y divide-amber-100 overflow-hidden rounded-xl border border-amber-200 bg-amber-50/50 dark:divide-stone-800 dark:border-amber-900 dark:bg-stone-900">
            {kPotvrzeni.map(({ r, d, prio }) => (
              <li key={d.id}>
                <Link href={`/dashboard/pravidla/${d.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-amber-50 dark:hover:bg-stone-800">
                  <span className="font-medium text-gray-900 dark:text-stone-100">
                    {d.nazev}{' '}
                    <span className="font-normal text-gray-500">
                      · {r.cyklus_od ? `přeškolení (výročí ${datumCz(r.cyklus_od)})` : `verze ${r.major}.${r.minor}`}
                    </span>
                    {prio && <span className="ml-2 text-xs text-red-600">prioritní</span>}
                  </span>
                  <Stitek stav={r.stav} lhuta={r.lhuta_do} potvrzeno={null} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(kat.data ?? []).map((k) => {
        const vKat = dokumenty.filter((d) => d.kategorie_id === k.id && verzePodleDok.has(d.id))
        if (!vKat.length) return null
        return (
          <section key={k.id} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{k.nazev}</h2>
            <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-stone-800 dark:border-stone-700 dark:bg-stone-900">
              {vKat.map((d) => {
                const { ucinna, budouci } = ucinnaABudouci(verzePodleDok.get(d.id) ?? [], dnes)
                const s = stavPodleDok.get(d.id)
                return (
                  <li key={d.id}>
                    <Link href={`/dashboard/pravidla/${d.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-gray-50 dark:hover:bg-stone-800">
                      <span>
                        <span className="font-medium text-gray-900 dark:text-stone-100">{d.nazev}</span>
                        <span className="ml-2 text-sm text-gray-500">
                          {ucinna ? `verze ${verzeTxt(ucinna)} od ${datumCz(ucinna.platnost_od)}` : 'zatím neplatí'}
                        </span>
                        {budouci && (
                          <span className="ml-2 text-xs text-amber-700">
                            nová {verzeTxt(budouci)} platí od {datumCz(budouci.platnost_od)}
                          </span>
                        )}
                      </span>
                      {s && <Stitek stav={s.stav} lhuta={s.lhuta_do} potvrzeno={s.potvrzeno_at} />}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {dokumenty.length === 0 && (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
          Zatím tu nejsou žádné dokumenty.
        </p>
      )}
    </div>
  )
}

/**
 * app/dashboard/pravidla/sprava/[dokumentId]/page.tsx
 * Detail dokumentu: metadata, verze, nahrání nové verze, zrušení, revize.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reditel } from '@/lib/pravidla/auth'
import { porovnejVerze } from '@/lib/pravidla/cislovani'
import { ucinnaABudouci, verzeTxt } from '@/lib/pravidla/data'
import { datumCz, jeUuid, LHUTA_VYCHOZI_DNI } from '@/lib/pravidla/vstup'
import { dnesPraha } from '@/lib/role'
import { DokumentForm } from '../_components/DokumentForm'
import { VerzeForm, type VerzeHodnoty } from '../_components/VerzeForm'
import { RevizeTlacitko, ZruseniForm } from '../_components/ZruseniForm'

export const metadata = { title: 'Dokument — Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

const karta = 'rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900'

export default async function DokumentPage({ params }: { params: Promise<{ dokumentId: string }> }) {
  const { dokumentId } = await params
  if (!jeUuid(dokumentId)) notFound()
  const ja = await reditel()
  if (!ja) notFound()
  const dnes = dnesPraha()

  const [{ data: d }, { data: kategorie }, { data: verze }] = await Promise.all([
    ja.supabase.from('pravidla_dokument').select('*').eq('id', dokumentId).maybeSingle(),
    ja.supabase.from('pravidla_kategorie').select('id, nazev').order('poradi').order('nazev'),
    ja.supabase.from('pravidla_verze').select('*').eq('dokument_id', dokumentId),
  ])
  if (!d) notFound()

  const seznam = [...(verze ?? [])].sort(porovnejVerze)
  const posledni = seznam[0] ?? null
  const { ucinna, budouci } = ucinnaABudouci(seznam, dnes)
  const zruseno = !!d.zruseno_k && d.zruseno_k <= dnes

  const vychoziVerze: VerzeHodnoty = {
    vyzaduje_potvrzeni: true,
    oznaceni: '',
    cj: '',
    platnost_od: '',
    schvalil: '',
    popis_zmen: posledni ? '' : 'První verze v Nilssonu.',
    lhuta_dni: String(posledni?.lhuta_dni ?? LHUTA_VYCHOZI_DNI),
    cilove_role: posledni?.cilove_role ?? [],
    priorita: posledni?.priorita ?? false,
    zverejnit_web: posledni?.zverejnit_web ?? false,
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/dashboard/pravidla/sprava" className="text-sm text-gray-500 hover:underline">
          ← Pravidla a postupy
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-stone-100">{d.nazev}</h1>
        <p className="text-sm text-gray-500">
          {ucinna ? `Platí verze ${verzeTxt(ucinna)} od ${datumCz(ucinna.platnost_od)}` : 'Zatím žádná účinná verze'}
          {budouci && ` · připravena verze ${verzeTxt(budouci)} od ${datumCz(budouci.platnost_od)}`}
          {d.zruseno_k && ` · ${zruseno ? 'zrušeno' : 'ruší se'} k ${datumCz(d.zruseno_k)}`}
        </p>
      </div>

      <section className={`${karta} space-y-2`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Verze</h2>
        {seznam.length === 0 ? (
          <p className="text-sm text-gray-500">Zatím žádná verze — nahrajte první níže.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr>
                <th className="py-1 pr-3">Verze</th>
                <th className="py-1 pr-3">Platnost od</th>
                <th className="py-1 pr-3">Nahráno</th>
                <th className="py-1 pr-3">Stav</th>
                <th className="py-1 pr-3">Web</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
              {seznam.map((v) => (
                <tr key={v.id}>
                  <td className="py-1.5 pr-3">
                    <Link href={`/dashboard/pravidla/sprava/verze/${v.id}`} className="font-medium text-teal-700 hover:underline dark:text-teal-400">
                      {verzeTxt(v)}
                    </Link>
                    {v.oznaceni && <span className="ml-1 text-xs text-gray-400">({v.oznaceni})</span>}
                  </td>
                  <td className="py-1.5 pr-3">{datumCz(v.platnost_od)}</td>
                  <td className="py-1.5 pr-3 text-gray-500">{datumCz(v.nahrano_at)}</td>
                  <td className="py-1.5 pr-3">
                    {v.id === ucinna?.id ? (
                      <span className="text-teal-700 dark:text-teal-400">platná</span>
                    ) : v.platnost_od > dnes ? (
                      <span className="text-amber-700">připravená</span>
                    ) : (
                      <span className="text-gray-400">nahrazená</span>
                    )}
                    {v.zamceno_at ? <span className="ml-2 text-xs text-gray-400">🔒</span> : null}
                  </td>
                  <td className="py-1.5 pr-3">{v.zverejnit_web ? 'ano' : '—'}</td>
                  <td className="py-1.5 text-right">
                    <Link
                      href={`/dashboard/pravidla/sprava/verze/${v.id}`}
                      title="Kontrolní otázky, kdo potvrdil, Záznam o seznámení, papírová potvrzení, úpravy"
                      className="inline-block whitespace-nowrap rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700"
                    >
                      Editace verze
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {!zruseno && !d.zruseno_k && (
        <section className={`${karta} space-y-3`}>
          <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Nahrát novou verzi</h2>
          <VerzeForm rezim="nova" dokumentId={d.id} posledni={posledni} vychozi={vychoziVerze} dnes={dnes} />
        </section>
      )}

      <section className={`${karta} space-y-3`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Údaje dokumentu</h2>
        <DokumentForm
          id={d.id}
          kategorie={kategorie ?? []}
          vychozi={{
            kategorie_id: d.kategorie_id,
            nazev: d.nazev,
            popis: d.popis ?? '',
            interval_preskoleni_mesice: d.interval_preskoleni_mesice ? String(d.interval_preskoleni_mesice) : '',
            datum_revize: d.datum_revize ?? '',
            pro_rodice: d.pro_rodice,
          }}
        />
        {!d.zruseno_k && (
          <div className="flex items-center gap-3 border-t border-gray-100 pt-3 text-sm dark:border-stone-800">
            <span className="text-gray-500">
              Další revize: <strong className={d.datum_revize && d.datum_revize <= dnes ? 'text-red-600' : ''}>{datumCz(d.datum_revize)}</strong>
            </span>
            <RevizeTlacitko id={d.id} />
          </div>
        )}
      </section>

      <section className={`${karta} space-y-3`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Zrušení dokumentu</h2>
        {d.zruseno_k && (
          <p className="text-sm text-gray-600 dark:text-stone-400">
            {zruseno ? 'Zrušeno' : 'Ruší se'} k {datumCz(d.zruseno_k)}
            {d.zruseno_poznamka ? ` — ${d.zruseno_poznamka}` : ''}. QR kódy všech verzí ukazují „Zrušeno“.
          </p>
        )}
        <ZruseniForm id={d.id} dnes={dnes} zrusenoK={d.zruseno_k} />
      </section>
    </div>
  )
}

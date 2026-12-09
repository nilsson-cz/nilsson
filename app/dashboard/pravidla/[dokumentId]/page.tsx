/**
 * app/dashboard/pravidla/[dokumentId]/page.tsx
 * Detail dokumentu pro zaměstnance: co se změnilo, prohlížeč s povinným
 * scrollem a potvrzení seznámení (PRD §5.2, TRD §8, §9.1). Archiv starších verzí.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { zamestnanec } from '@/lib/pravidla/auth'
import { porovnejVerze } from '@/lib/pravidla/cislovani'
import { ucinnaABudouci, verzeTxt } from '@/lib/pravidla/data'
import { VEREJNA_ADRESA, ensureRazitkovana, signedUrl } from '@/lib/pravidla/storage'
import { datumCz, jeUuid } from '@/lib/pravidla/vstup'
import { dnesPraha } from '@/lib/role'
import { CteniAPotvrzeni } from '../_components/CteniAPotvrzeni'
import { bezOdpovedi, otisk } from '@/lib/pravidla/kviz'
import { otazkyRady } from '@/lib/pravidla/kviz-data'

export const metadata = { title: 'Dokument — Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

function casCz(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default async function PravidloPage({ params }: { params: Promise<{ dokumentId: string }> }) {
  const { dokumentId } = await params
  if (!jeUuid(dokumentId)) notFound()
  const ja = await zamestnanec()
  if (!ja) notFound()
  const dnes = dnesPraha()

  const [{ data: d }, { data: verze }, { data: stav }] = await Promise.all([
    ja.supabase.from('pravidla_dokument').select('id, nazev, popis, zruseno_k').eq('id', dokumentId).maybeSingle(),
    ja.supabase.from('pravidla_verze').select('*').eq('dokument_id', dokumentId),
    ja.supabase.rpc('pravidla_stav', { p_staff_id: ja.staffId }),
  ])
  if (!d || !verze?.length) notFound()

  const seznam = [...verze].sort(porovnejVerze)
  const nejnovejsi = seznam[0]
  const { ucinna } = ucinnaABudouci(seznam, dnes)
  const r = (stav ?? []).find((x) => x.dokument_id === d.id)
  const zruseno = !!d.zruseno_k && d.zruseno_k <= dnes

  // Co je nového od naposledy potvrzené hlavní verze (nebo jen popis nejnovější).
  const [potvrzenyMajor] = (r?.potvrzeno_verze ?? '').split('.').map(Number)
  const zmeny = seznam.filter((v) =>
    r?.stav === 'potvrzeno' ? v.id === nejnovejsi.id : potvrzenyMajor ? v.major > potvrzenyMajor : v.id === nejnovejsi.id,
  )

  let pdfUrl: string | null = null
  let chybaPdf: string | null = null
  try {
    const admin = createSupabaseAdmin()
    const cesta = await ensureRazitkovana(admin, nejnovejsi, VEREJNA_ADRESA)
    pdfUrl = await signedUrl(admin, cesta)
  } catch (e) {
    console.error('[pravidla] detail PDF:', e)
    chybaPdf = 'PDF se nepodařilo připravit. Zkuste stránku obnovit.'
  }

  const potvrzenoText =
    r?.stav === 'potvrzeno' && r.potvrzeno_at ? `Seznámení potvrzeno ${casCz(r.potvrzeno_at)} (verze ${r.potvrzeno_verze})` : null

  // Kontrolní otázky (F3): jen když je co potvrzovat; správná odpověď zůstává na serveru.
  const potvrditLze = !zruseno && (r?.stav === 'ceka' || r?.stav === 'po_lhute')
  const otazky = potvrditLze ? await otazkyRady(createSupabaseAdmin(), nejnovejsi.dokument_id, nejnovejsi.major) : []
  const kviz = otazky.length ? { otazky: bezOdpovedi(otazky), otisk: otisk(otazky) } : null

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div>
        <Link href="/dashboard/pravidla" className="text-sm text-gray-500 hover:underline">
          ← Pravidla a postupy
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-stone-100">{d.nazev}</h1>
        <p className="text-sm text-gray-500">
          Verze {verzeTxt(nejnovejsi)} · platnost od {datumCz(nejnovejsi.platnost_od)}
          {nejnovejsi.cj && ` · č. j. ${nejnovejsi.cj}`}
          {nejnovejsi.schvalil && ` · ${nejnovejsi.schvalil}`}
        </p>
        {d.popis && <p className="mt-1 text-sm text-gray-600 dark:text-stone-400">{d.popis}</p>}
      </div>

      {zruseno && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          Dokument byl zrušen k {datumCz(d.zruseno_k)}. Už neplatí.
        </p>
      )}
      {!zruseno && ucinna && ucinna.id !== nejnovejsi.id && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Tato verze platí až od {datumCz(nejnovejsi.platnost_od)}. Do té doby platí verze {verzeTxt(ucinna)} (v archivu níže).
        </p>
      )}

      {(r?.stav === 'ceka' || r?.stav === 'po_lhute') && (
        <p
          className={`rounded-lg border p-3 text-sm ${
            r.stav === 'po_lhute' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {r.cyklus_od
            ? `Periodické přeškolení (výročí ${datumCz(r.cyklus_od)}): přečtěte si dokument znovu a potvrďte seznámení`
            : 'Prosíme o přečtení a potvrzení seznámení'}{' '}
          {r.stav === 'po_lhute' ? '— lhůta uplynula' : 'do'} {datumCz(r.lhuta_do)}.
        </p>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="mb-2 text-sm font-semibold text-gray-700 dark:text-stone-300">Co se změnilo</h2>
        <ul className="space-y-2 text-sm">
          {zmeny.map((v) => (
            <li key={v.id}>
              <span className="font-medium">Verze {verzeTxt(v)}</span>{' '}
              <span className="text-gray-500">({datumCz(v.platnost_od)})</span>
              <p className="whitespace-pre-line text-gray-700 dark:text-stone-300">{v.popis_zmen}</p>
            </li>
          ))}
        </ul>
      </section>

      {pdfUrl ? (
        <CteniAPotvrzeni
          verzeId={nejnovejsi.id}
          pdfUrl={pdfUrl}
          stahnoutHref={`/api/pravidla/verze/${nejnovejsi.id}/pdf`}
          potvrzeno={potvrzenoText}
          potvrditLze={potvrditLze}
          kviz={kviz}
        />
      ) : (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{chybaPdf}</p>
      )}

      {seznam.length > 1 && (
        <details className="rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
          <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-stone-300">Starší verze</summary>
          <ul className="mt-2 divide-y divide-gray-100 text-sm dark:divide-stone-800">
            {seznam.slice(1).map((v) => (
              <li key={v.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>
                  Verze {verzeTxt(v)} <span className="text-gray-500">· platnost od {datumCz(v.platnost_od)}</span>
                  {v.id === ucinna?.id && <span className="ml-2 text-xs text-teal-700">platí nyní</span>}
                </span>
                <a href={`/api/pravidla/verze/${v.id}/pdf`} className="text-teal-700 hover:underline dark:text-teal-400">
                  Stáhnout PDF
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

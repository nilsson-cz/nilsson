// app/portal/skolni-rad/page.tsx
// Školní řád (a další dokumenty pro rodiče) — seznámení zákonného zástupce
// (TRD-pravidla-a-postupy-rodice-2026-12-09, R-1). Jeden dokument = rovnou detail.

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { rodic, stavRodice } from '@/lib/pravidla/rodice'
import { datumCz } from '@/lib/pravidla/vstup'
import { DokumentRodic } from './_components/DokumentRodic'

export const metadata = { title: 'Školní řád | Nilsson' }
export const dynamic = 'force-dynamic'

const STAV = {
  potvrzeno: { text: 'potvrzeno', barva: 'text-teal-700 dark:text-teal-400' },
  ceka: { text: 'k potvrzení', barva: 'text-amber-700 dark:text-amber-400' },
  po_lhute: { text: 'po termínu', barva: 'text-red-700 dark:text-red-400' },
} as const

export default async function SkolniRadPage() {
  const r = await rodic()
  if (!r) redirect('/portal/login')
  const stav = await stavRodice(r)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-(--portal-text)">Školní řád</h1>
        <p className="mt-1 text-sm text-(--portal-text-subtle)">
          Pravidla školy, se kterými jako zákonný zástupce potvrzujete seznámení. Každý zákonný zástupce potvrzuje sám za sebe.
        </p>
      </div>

      {stav.length === 0 ? (
        <p className="text-sm text-(--portal-text-subtle)">Škola zatím nezveřejnila žádný dokument k seznámení.</p>
      ) : stav.length === 1 ? (
        <DokumentRodic stav={stav[0]} />
      ) : (
        <Seznam stav={stav} />
      )}
    </div>
  )
}

async function Seznam({ stav }: { stav: Awaited<ReturnType<typeof stavRodice>> }) {
  const { data: dok } = await createSupabaseAdmin()
    .from('pravidla_dokument')
    .select('id, nazev')
    .in('id', stav.map((s) => s.dokument_id))
  const nazev = new Map((dok ?? []).map((d) => [d.id, d.nazev]))
  const serazene = [...stav].sort(
    (a, b) => Number(a.stav === 'potvrzeno') - Number(b.stav === 'potvrzeno') || (nazev.get(a.dokument_id) ?? '').localeCompare(nazev.get(b.dokument_id) ?? '', 'cs'),
  )
  return (
    <ul className="divide-y divide-(--portal-border) rounded-xl border border-(--portal-border) bg-(--portal-surface)">
      {serazene.map((s) => (
        <li key={s.dokument_id}>
          <Link href={`/portal/skolni-rad/${s.dokument_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-(--portal-surface-hover)">
            <span className="text-sm font-medium text-(--portal-text)">{nazev.get(s.dokument_id) ?? 'Dokument'}</span>
            <span className={`text-xs ${STAV[s.stav].barva}`}>
              {STAV[s.stav].text}
              {s.stav !== 'potvrzeno' && ` do ${datumCz(s.lhuta_do)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

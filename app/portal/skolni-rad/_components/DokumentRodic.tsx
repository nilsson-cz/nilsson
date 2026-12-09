// app/portal/skolni-rad/_components/DokumentRodic.tsx
// Detail dokumentu pro rodiče (TRD rodiče §3.2): co se změnilo, lhůta, PDF
// s QR kódem a potvrzení seznámení po dočtení. Bez kontrolních otázek.
// Data čte service rolí — volající už ověřil okruh přes pravidla_stav_zz.

import { createSupabaseAdmin } from '@/lib/supabase-server'
import { verzeTxt } from '@/lib/pravidla/data'
import type { StavRodice } from '@/lib/pravidla/rodice'
import { VEREJNA_ADRESA, ensureRazitkovana, signedUrl } from '@/lib/pravidla/storage'
import { datumCz } from '@/lib/pravidla/vstup'
import { dnesPraha } from '@/lib/role'
import { CteniAPotvrzeni } from '@/app/dashboard/pravidla/_components/CteniAPotvrzeni'
import { potvrditRodic } from '../actions'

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

export async function DokumentRodic({ stav, nadpis = true }: { stav: StavRodice; nadpis?: boolean }) {
  const admin = createSupabaseAdmin()
  const [{ data: d }, { data: v }] = await Promise.all([
    admin.from('pravidla_dokument').select('nazev, popis').eq('id', stav.dokument_id).maybeSingle(),
    admin.from('pravidla_verze').select('*').eq('id', stav.verze_id).maybeSingle(),
  ])
  if (!d || !v) return <p className="text-sm text-(--portal-text-subtle)">Dokument se nepodařilo načíst.</p>

  let pdfUrl: string | null = null
  try {
    pdfUrl = await signedUrl(admin, await ensureRazitkovana(admin, v, VEREJNA_ADRESA))
  } catch (e) {
    console.error('[pravidla] portál PDF:', e)
  }

  const ceka = stav.stav !== 'potvrzeno'
  const budouci = v.platnost_od > dnesPraha()

  return (
    <div className="space-y-4">
      {nadpis && (
        <div>
          <h2 className="text-lg font-semibold text-(--portal-text)">{d.nazev}</h2>
          <p className="text-sm text-(--portal-text-subtle)">
            Verze {verzeTxt(v)} · {budouci ? 'platí od' : 'platná od'} {datumCz(v.platnost_od)}
            {v.cj && ` · č. j. ${v.cj}`}
          </p>
        </div>
      )}

      {ceka && (
        <p
          className={`rounded-lg border px-3 py-2 text-sm ${
            stav.stav === 'po_lhute'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200'
              : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200'
          }`}
        >
          Prosíme, přečtěte si dokument a potvrďte, že jste se s ním seznámil(a)
          {stav.stav === 'po_lhute' ? ' — termín byl' : ', nejpozději do'} {datumCz(stav.lhuta_do)}.
        </p>
      )}

      {d.popis && <p className="text-sm text-(--portal-text-muted)">{d.popis}</p>}
      {v.popis_zmen && (
        <div className="rounded-lg border border-(--portal-border) bg-(--portal-surface) p-3 text-sm">
          <p className="mb-1 font-medium text-(--portal-text)">Co se změnilo</p>
          <p className="whitespace-pre-line text-(--portal-text-muted)">{v.popis_zmen}</p>
        </div>
      )}

      {pdfUrl ? (
        <CteniAPotvrzeni
          verzeId={v.id}
          pdfUrl={pdfUrl}
          stahnoutHref={`/api/pravidla/verze/${v.id}/pdf`}
          potvrzeno={
            !ceka && stav.potvrzeno_at ? `Seznámení potvrzeno ${casCz(stav.potvrzeno_at)} (verze ${stav.potvrzeno_verze})` : null
          }
          potvrditLze={ceka}
          potvrditAkce={potvrditRodic}
          textTlacitka="Seznámil(a) jsem se se školním řádem"
        />
      ) : (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          PDF se nepodařilo připravit. Zkuste stránku obnovit.
        </p>
      )}
    </div>
  )
}

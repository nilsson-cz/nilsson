/**
 * app/dashboard/zapis/page.tsx
 * Server Component — hlavní stránka zápisu do 1. ročníku: postup (vývojový
 * diagram), okno a termíny, uzavření přihlášek. Seznam žádostí je na /zadosti.
 *
 * Guard: jen director, stejně jako zbytek modulu.
 */

import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import {
  aktualniRokZapisu,
  getEnrollmentApplications,
  getEnrollmentSettings,
} from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { postupZapisu, spoctiZadosti } from '@/lib/enrollment/postup'
import { jeEditovatelne } from '@/lib/enrollment/types'
import EnrollmentWindowPanel from './_components/EnrollmentWindowPanel'
import { tlacitko } from './_components/prvky'
import PostupZapisu from './_components/PostupZapisu'
import RozeslatCisla from './_components/RozeslatCisla'
import UzavritPrihlasky from './_components/UzavritPrihlasky'

export const metadata = { title: 'Zápis — IS Nilsson' }
export const dynamic = 'force-dynamic'

function dnesPraha(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(new Date())
}

function datumCas(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function datumCz(iso: string): string {
  const [r, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}. ${r}`
}

export default async function ZapisPostupPage() {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')

  if (!jeReditel) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-semibold text-gray-900 mb-4">Zápis</h1>
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
          Tato sekce je dostupná pouze pro ředitele.
        </div>
      </div>
    )
  }

  const rok = aktualniRokZapisu()
  const [zadosti, settings, { rizeni, vsichni }] = await Promise.all([
    getEnrollmentApplications({ typ: 'zapis', rokZapisu: rok }),
    getEnrollmentSettings(),
    nactiHodnoceni(rok),
  ])
  const { uzavrenoAt } = rizeni

  const dnes = dnesPraha()
  const pocty = spoctiZadosti(zadosti.map((z) => z.stav))
  const kroky = postupZapisu({
    ...pocty,
    uzavrenoAt,
    protokolAt: rizeni.protokolAt,
    zverejnenoAt: rizeni.zverejnenoAt,
    sNavrhem: vsichni.filter((u) => u.navrh && (u.stav === 'k_rozhodnuti' || u.stav === 'dotaznik_odeslan')).length,
    terminZapisu: settings.termin_zapisu,
    terminNahlizeni: settings.termin_nahlizeni,
    terminSeznamu: settings.termin_seznamu,
    dnes,
  })
  const rozpracovane = zadosti
    .filter((z) => jeEditovatelne(z.stav))
    .map((z) => `${z.dite_jmeno} ${z.dite_prijmeni}`.trim() || 'beze jména')
  const bezEmailu = zadosti.filter((z) => z.registracni_cislo && !z.registracni_cislo_email_at).length

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Zápis do 1. ročníku {rok}/{rok + 1}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {uzavrenoAt ? `Přihlášky uzavřeny ${datumCas(uzavrenoAt)}` : 'Přihlášky zatím nejsou uzavřené'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/zapis/komise" className={tlacitko}>Komise a body</Link>
        <Link href="/dashboard/zapis/vysledky" className={tlacitko}>Výsledky</Link>
        <Link
          href="/dashboard/zapis/zadosti"
          className="inline-flex items-center rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 transition-colors"
        >
          Žádosti o zápis a přestup →
        </Link>
        </div>
      </div>

      <PostupZapisu kroky={kroky} />

      <RozeslatCisla pocet={bezEmailu} />

      <EnrollmentWindowPanel
        initialOtevren={settings.zapis_otevren}
        initialOknoOd={settings.okno_od}
        initialOknoDo={settings.okno_do}
        initialTerminZapisu={settings.termin_zapisu}
        initialTerminNahlizeni={settings.termin_nahlizeni}
        initialTerminSeznamu={settings.termin_seznamu}
        uzavreno={uzavrenoAt !== null}
      />

      {!uzavrenoAt && (
        <UzavritPrihlasky
          rok={rok}
          odeslane={pocty.odeslane}
          rozpracovane={rozpracovane}
          predTerminem={settings.termin_zapisu && dnes < settings.termin_zapisu ? datumCz(settings.termin_zapisu) : null}
        />
      )}
    </div>
  )
}

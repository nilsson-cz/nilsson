/**
 * app/dashboard/zamestnanci/nastup/[id]/page.tsx
 * Director-only — detail nástupu (TRD Zaměstnanci F1 §7.2, PR N3):
 * dotazník po sekcích, přílohy, akce podle stavu (poslat znovu, vrátit,
 * zrušit, schválit), PDF formulář pro účetní a datum podpisu.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeStavNastupu, STAV_NASTUPU_BARVA, STAV_NASTUPU_LABEL } from '@/lib/zamestnanci/nastup'
import { normalizujDotaznik } from '@/lib/zamestnanci/dotaznik'
import { DRUHY_PRILOH } from '@/lib/zamestnanci/storage'
import { odhadZPozice, skolniRokZData } from '@/lib/zamestnanci/schvaleni'
import DotaznikPrehled from '@/components/zamestnanci/DotaznikPrehled'
import Prilohy, { type PrilohaRadek } from '@/app/nastup/_components/Prilohy'
import NastupAkce from '../../_components/NastupAkce'
import SchvalitForm from './_components/SchvalitForm'
import VratitForm from './_components/VratitForm'
import PodpisForm from './_components/PodpisForm'

export const metadata = { title: 'Nástup zaměstnance — IS Nilsson' }
export const dynamic = 'force-dynamic'

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function datum(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' }) : '—'
}

/** Dnešek v Praze (YYYY-MM-DD) — force-dynamic, počítá se na požadavek. */
function dnes(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(new Date())
}

export default async function NastupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!RE_UUID.test(id)) notFound()

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('staff').select('role').eq('user_id', user!.id).maybeSingle()
  if (me?.role !== 'director') {
    return <div className="p-6 text-sm text-gray-500">Tato sekce je dostupná pouze pro ředitele.</div>
  }

  const { data: n } = await supabase
    .from('zamestnanec_nastup')
    .select('id, jmeno, prijmeni, email, pozice_popis, planovany_nastup, stav, user_id, data, odeslano_at, vraceno_at, vraceno_duvod, schvaleno_at, staff_id, formular_podepsan_dne, zruseno_at, zruseno_duvod, pozvanka_plati_do, created_at')
    .eq('id', id)
    .maybeSingle()
  if (!n || !jeStavNastupu(n.stav)) notFound()

  const zacatek = n.planovany_nastup ?? dnes()
  const rok = skolniRokZData(zacatek)
  const [{ data: prilohyRaw }, { data: tridy }, { data: osobni }] = await Promise.all([
    supabase.from('zamestnanec_priloha').select('id, druh, nazev_souboru, velikost').eq('nastup_id', id).order('created_at'),
    n.stav === 'odeslan'
      ? supabase.from('groups').select('id, name, school_year').eq('school_year', rok).order('name')
      : Promise.resolve({ data: [] as { id: string; name: string; school_year: string }[] }),
    n.staff_id
      ? supabase.from('staff_osobni_udaje').select('formular_vydan_at').eq('staff_id', n.staff_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const prilohy: PrilohaRadek[] = prilohyRaw ?? []
  const maData = n.data && typeof n.data === 'object' && Object.keys(n.data).length > 0
  const d = maData ? normalizujDotaznik(n.data) : null
  const stav = n.stav
  const aktivni = stav !== 'schvalen' && stav !== 'zrusen'

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <Link href="/dashboard/zamestnanci" className="text-sm text-gray-500 hover:underline">← Zaměstnanci</Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">{n.jmeno} {n.prijmeni}</h1>
            <p className="text-sm text-gray-500">
              {n.email}{n.pozice_popis ? ` · ${n.pozice_popis}` : ''} · plánovaný nástup {datum(n.planovany_nastup)}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STAV_NASTUPU_BARVA[stav]}`}>{STAV_NASTUPU_LABEL[stav]}</span>
        </div>
      </div>

      <Karta>
        <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-0.5">
          <li>Pozvánka vytvořena {datum(n.created_at)}{n.user_id ? ', otevřena' : `, platí do ${datum(n.pozvanka_plati_do)}`}</li>
          {n.odeslano_at && <li>Dotazník odeslán {datum(n.odeslano_at)}</li>}
          {n.vraceno_at && <li>Vráceno k opravě {datum(n.vraceno_at)}: {n.vraceno_duvod}</li>}
          {n.schvaleno_at && <li>Schváleno {datum(n.schvaleno_at)}</li>}
          {n.zruseno_at && <li>Zrušeno {datum(n.zruseno_at)}{n.zruseno_duvod ? `: ${n.zruseno_duvod}` : ''}</li>}
        </ul>
        {aktivni && (
          <div className="pt-2">
            <NastupAkce id={n.id} lzePoslatZnovu={!n.user_id} />
          </div>
        )}
      </Karta>

      {(stav === 'odeslan' || stav === 'schvalen') && (
        <Karta nadpis="Formulář pro mzdovou účetní">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            PDF se všemi údaji, prohlášením a informací o zpracování osobních údajů. Zaměstnanec ho podepíše
            vlastnoručně, pak ho předáte účetní.
            {osobni?.formular_vydan_at && <> Naposledy vytištěn {datum(osobni.formular_vydan_at)}.</>}
          </p>
          <a href={`/dashboard/zamestnanci/nastup/${n.id}/formular`} target="_blank" rel="noopener"
            className="inline-block rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-sm text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
            Stáhnout formulář (PDF)
          </a>
          {stav === 'schvalen' && <PodpisForm id={n.id} datum={n.formular_podepsan_dne} />}
        </Karta>
      )}

      {stav === 'odeslan' && (
        <>
          <Karta nadpis="Schválit a založit zaměstnance">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Vznikne záznam zaměstnance s rolí a třídou, osobní údaje se uloží do jeho karty a při dalším
              přihlášení vstoupí rovnou do IS. Role je odhadnutá z pozice — zkontrolujte ji.
            </p>
            <SchvalitForm
              id={n.id}
              odhad={odhadZPozice(n.pozice_popis)}
              zacatek={zacatek}
              tridy={(tridy ?? []).map((t) => ({ id: t.id, nazev: t.name }))}
              skolniRok={rok}
            />
          </Karta>
          <Karta nadpis="Vrátit k opravě">
            <VratitForm id={n.id} />
          </Karta>
        </>
      )}

      <Karta nadpis="Osobní dotazník">
        {d ? <DotaznikPrehled d={d} email={n.email} /> : <p className="text-sm text-gray-500">Zatím nic nevyplněno.</p>}
      </Karta>

      <Karta nadpis="Přílohy">
        {prilohy.length
          ? <Prilohy nastupId={n.id} prilohy={prilohy} druhy={DRUHY_PRILOH} editovatelne={false} />
          : <p className="text-sm text-gray-500">Bez příloh.</p>}
      </Karta>
    </div>
  )
}

function Karta({ nadpis, children }: { nadpis?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3">
      {nadpis && <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">{nadpis}</h2>}
      {children}
    </section>
  )
}

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeStavNastupu, STAV_NASTUPU_LABEL } from '@/lib/zamestnanci/nastup'
import { normalizujDotaznik, prazdnyDotaznik } from '@/lib/zamestnanci/dotaznik'
import { DRUHY_PRILOH } from '@/lib/zamestnanci/storage'
import { renderMarkdown } from '@/app/zivot/_lib/markdown'
import DotaznikPrehled from '@/components/zamestnanci/DotaznikPrehled'
import { countryOptions } from '@/lib/countries'
import Dotaznik from './_components/Dotaznik'
import Prilohy, { type PrilohaRadek } from './_components/Prilohy'

// app/nastup/page.tsx
// Stránka nového zaměstnance během nástupu (TRD Zaměstnanci F1 §7.1).
// Ve stavech pozvan/rozpracovan/vracen osobní dotazník + přílohy, po odeslání
// read-only přehled. Data přes RLS zamestnanec_nastup_self_select.

export const dynamic = 'force-dynamic'

function datum(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' }) : ''
}

export default async function NastupPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/nastup/prihlaseni')

  const { data: nastup } = await supabase
    .from('zamestnanec_nastup')
    .select('id, jmeno, prijmeni, stav, planovany_nastup, vraceno_duvod, odeslano_at, data')
    .eq('user_id', user.id)
    .neq('stav', 'zrusen')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!nastup || !jeStavNastupu(nastup.stav)) {
    return (
      <Karta nadpis="Nástup nenalezen">
        <p>
          K účtu <strong>{user.email}</strong> nemáme žádný nástup. Otevřete prosím odkaz z e-mailové
          pozvánky od ředitele školy. Pokud jste přihlášeni jinou adresou, odhlaste se.
        </p>
        <form action="/auth/signout" method="post">
          <button type="submit" className="mt-2 px-4 py-2 rounded-lg border border-(--portal-border) text-sm">
            Odhlásit se
          </button>
        </form>
      </Karta>
    )
  }

  const stav = nastup.stav
  const editovatelne = stav === 'pozvan' || stav === 'rozpracovan' || stav === 'vracen'
  const ulozeno = nastup.data && typeof nastup.data === 'object' && Object.keys(nastup.data).length > 0
  const dotaznik = ulozeno ? normalizujDotaznik(nastup.data) : prazdnyDotaznik(nastup.jmeno, nastup.prijmeni)

  const [{ data: prilohyRaw }, { data: nastaveni }] = await Promise.all([
    supabase.from('zamestnanec_priloha').select('id, druh, nazev_souboru, velikost')
      .eq('nastup_id', nastup.id).order('created_at'),
    supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle(),
  ])
  const prilohy: PrilohaRadek[] = prilohyRaw ?? []
  const prilohyUi = <Prilohy nastupId={nastup.id} prilohy={prilohy} druhy={DRUHY_PRILOH} editovatelne={editovatelne} />

  return (
    <div className="max-w-3xl mx-auto py-2 space-y-5">
      <div className="portal-card p-5 space-y-2 text-sm text-(--portal-text-muted)">
        <h1 className="text-lg font-semibold text-(--portal-text)">Vítejte, {nastup.jmeno}</h1>
        <p>
          Stav: <strong>{STAV_NASTUPU_LABEL[stav]}</strong>
          {nastup.planovany_nastup && <> · plánovaný nástup {datum(nastup.planovany_nastup)}</>}
        </p>
        {editovatelne && (
          <p>
            Vyplňte prosím osobní dotazník zaměstnance. Údaje potřebuje mzdová účetní a vycházejí
            z nich i pracovní smlouva a další dokumenty. Povinná pole jsou označená hvězdičkou.
          </p>
        )}
        {stav === 'vracen' && nastup.vraceno_duvod && (
          <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-orange-800">
            <strong>Ředitel vrátil dotazník k opravě:</strong> {nastup.vraceno_duvod}
          </div>
        )}
        {stav === 'odeslan' && (
          <p>Dotazník jste odeslali {datum(nastup.odeslano_at)}. Teď ho zkontroluje ředitel školy — dáme vám vědět.</p>
        )}
        {stav === 'schvalen' && (
          <p>
            Nástup je schválený. <Link href="/auth/rozcestnik" className="underline">Pokračovat do IS Nilsson</Link>
          </p>
        )}
      </div>

      {editovatelne ? (
        <Dotaznik
          zeme={countryOptions()}
          nastupId={nastup.id}
          email={user.email ?? ''}
          vychozi={dotaznik}
          prohlaseniHtml={nastaveni?.prohlaseni_md ? renderMarkdown(nastaveni.prohlaseni_md) : null}
          gdprHtml={nastaveni?.gdpr_md ? renderMarkdown(nastaveni.gdpr_md) : null}
          prilohy={prilohyUi}
        />
      ) : stav === 'odeslan' ? (
        <>
          <div className="portal-card p-5">
            <DotaznikPrehled d={dotaznik} email={user.email} />
          </div>
          <div className="portal-card p-5 space-y-3">
            <h2 className="text-base font-semibold text-(--portal-text)">Přílohy</h2>
            {prilohyUi}
          </div>
        </>
      ) : null}
    </div>
  )
}

function Karta({ nadpis, children }: { nadpis: string; children: React.ReactNode }) {
  return (
    <div className="max-w-xl mx-auto py-4">
      <div className="portal-card p-6 space-y-3 text-sm text-(--portal-text-muted)">
        <h1 className="text-lg font-semibold text-(--portal-text)">{nadpis}</h1>
        {children}
      </div>
    </div>
  )
}

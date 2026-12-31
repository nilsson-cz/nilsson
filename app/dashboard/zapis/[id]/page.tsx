/**
 * app/dashboard/zapis/[id]/page.tsx
 * Server Component — director-only detail žádosti + zápis rozhodnutí.
 */

import { druhyZastupceDuvodLabel } from '@/lib/enrollment/druhy-zastupce'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import {
  getEnrollmentApplicationDetail,
  getEnrollmentGuardians,
  getEnrollmentDecisions,
  odvodRokZapisuZDatumu,
} from '@/lib/enrollment/dashboard-queries'
import { STAV_LABELS, STAV_VARIANT, VEKOVA_KATEGORIE_LABELS, type EnrollmentVekovaKategorie, type EnrollmentStav } from '@/lib/enrollment/types'
import { ROZHODNUTI_LABELS, dostupneAkce, type EnrollmentRozhodnuti } from '@/lib/enrollment/rozhodnuti'
import { dostupneDokumenty, predRozhodnutimDokumenty } from '@/lib/enrollment/dokumenty'
import { countryName } from '@/lib/countries'
import DecisionForm from './_components/DecisionForm'
import DokumentyPanel from './_components/DokumentyPanel'
import PredchoziSkolaEditor from './_components/PredchoziSkolaEditor'
import SpadovaSkolaEditor from './_components/SpadovaSkolaEditor'
import { adresatZRejstriku } from '@/lib/enrollment/spadova-skola'
import { nactiRizeni } from '@/lib/enrollment/komise-queries'

export const metadata = { title: 'Detail žádosti — IS Nilsson' }
export const dynamic = 'force-dynamic'

function formatDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' })
}

/** Předchozí škola + IZOP pro kontrolu ředitelem (migrace 139). */
function predchoziSkolaText(
  app: { predchozi_skola_volba: string | null; predchozi_skola_izo: string | null; predchozi_skola_stat: string | null },
  nazev: string | null,
): string | null {
  switch (app.predchozi_skola_volba) {
    case 'rejstrik': return `${nazev ?? '—'} (IZO ${app.predchozi_skola_izo})`
    case 'nechodilo': return 'Nechodilo do MŠ (IZOP 000000000)'
    case 'zahranici': return `${[nazev, countryName(app.predchozi_skola_stat)].filter(Boolean).join(', ')} — zahraničí${app.predchozi_skola_izo ? ` (IZOP ${app.predchozi_skola_izo})` : ''}`
    case 'nenalezeno': return `${nazev ?? '—'} — rodič nenašel v rejstříku, IZOP doplnit`
    default: return nazev
  }
}

function Radek({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between py-1.5 text-sm border-b border-gray-50 last:border-0">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 font-medium text-right">{value ?? '—'}</span>
    </div>
  )
}

export default async function ZapisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: staffRaw } = await supabase
    .from('staff')
    .select('role')
    .eq('user_id', user!.id)
    .maybeSingle()
  const isDirector = (staffRaw as { role?: string } | null)?.role === 'director'

  if (!isDirector) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
          Tato sekce je dostupná pouze pro ředitele.
        </div>
      </div>
    )
  }

  const app = await getEnrollmentApplicationDetail(id)
  if (!app) notFound()

  // Předchozí škola: před přijetím ji ředitel může doplnit / opravit (IZOP).
  const skolaRadek = (label: string, druh: 'A00' | 'B00', nazev: string | null) =>
    app.student_id
      ? <Radek label={label} value={predchoziSkolaText(app, nazev)} />
      : (
        <PredchoziSkolaEditor
          applicationId={app.id} druh={druh} label={label}
          text={predchoziSkolaText(app, nazev)}
          initial={{ volba: app.predchozi_skola_volba, izo: app.predchozi_skola_izo, nazev, stat: app.predchozi_skola_stat }}
        />
      )

  const [guardians, decisions, rizeni] = await Promise.all([
    getEnrollmentGuardians(id),
    getEnrollmentDecisions(id),
    app.typ === 'zapis' ? nactiRizeni(odvodRokZapisuZDatumu(app.created_at)) : null,
  ])
  const cekaNaZverejneni = rizeni !== null && !rizeni.zverejnenoAt && app.stav === 'k_rozhodnuti'

  const owner = guardians.find((g) => g.role_v_zadosti === 'vlastnik')
  const coGuardians = guardians.filter((g) => g.role_v_zadosti !== 'vlastnik')
  const akce = dostupneAkce(app.stav, app.typ, !cekaNaZverejneni)
  const posledniRozhodnuti = (decisions[0]?.rozhodnuti as EnrollmentRozhodnuti | undefined) ?? null
  const dokumenty = [
    ...dostupneDokumenty(app.typ, posledniRozhodnuti),
    ...predRozhodnutimDokumenty(app.typ, app.stav as EnrollmentStav),
  ]
  // Školy z rejstříku: spádová (+ návrh mapy) a dosavadní — pro zobrazení
  // a předvyplnění adresáta oznámení.
  const izaSkol = [
    app.spadova_skola_izo,
    ...(app.spadova_skola_navrh ?? []),
    app.predchozi_skola_volba === 'rejstrik' ? app.predchozi_skola_izo : null,
  ].filter((v): v is string => !!v)
  const { data: skolyRaw } = izaSkol.length
    ? await supabase.from('skolsky_rejstrik').select('izo, nazev, ulice, psc, obec, reditel').in('izo', izaSkol)
    : { data: [] }
  const skolaPodleIzo = new Map((skolyRaw ?? []).map((s) => [s.izo, s]))
  const spadova = app.spadova_skola_izo ? skolaPodleIzo.get(app.spadova_skola_izo) ?? null : null
  const dosavadni = app.typ === 'prestup' && app.predchozi_skola_volba === 'rejstrik' && app.predchozi_skola_izo
    ? skolaPodleIzo.get(app.predchozi_skola_izo) ?? null
    : null
  const spadovaNavrh = (app.spadova_skola_navrh ?? [])
    .map((izo) => skolaPodleIzo.get(izo))
    .filter((s): s is NonNullable<typeof s> => !!s)
  const ZDROJ_SPADOVE: Record<string, string> = {
    mapa: 'potvrzeno rodičem podle mapy spádovosti',
    rodic: 'vybral rodič',
    reditel: 'doplnil ředitel',
  }
  const mapaNabizi = spadovaNavrh.map((s) => s.nazev).join(', ')
  const spadovaText = spadova
    ? `${spadova.nazev} (IZO ${spadova.izo}) — ${ZDROJ_SPADOVE[app.spadova_skola_zdroj ?? ''] ?? ''}${
        app.spadova_skola_zdroj === 'rodic' && mapaNabizi ? `; mapa nabízela: ${mapaNabizi}` : ''
      }`
    : app.spadova_skola_zdroj === 'nevim'
      ? `neznámá${mapaNabizi ? ` — mapa nabízí: ${mapaNabizi}` : ''}`
      : '—'

  // Prefill pro odklad: nástup posunutý o rok proti roku zápisu.
  const rokZapisu = odvodRokZapisuZDatumu(app.created_at)
  const dokumentyPrefill = {
    dosavadniSkola: app.soucasna_skola || app.dosavadni_skola || '',
    adresatSpadova: spadova ? adresatZRejstriku(spadova) : null,
    adresatDosavadni: dosavadni ? adresatZRejstriku(dosavadni) : null,
    cilovySkolniRok: decisions[0]?.cilovy_school_year || `${rokZapisu + 1}/${rokZapisu + 2}`,
    datumNastupuText: decisions[0]?.datum_nastupu
      ? formatDate(decisions[0].datum_nastupu)
      : `1. září ${rokZapisu + 1}`,
    skolniRok: decisions[0]?.cilovy_school_year || `${rokZapisu}/${rokZapisu + 1}`,
    oduvodneniNeprijeti: posledniRozhodnuti === 'nepryjat_kapacita' ? decisions[0]?.duvod ?? '' : '',
    zastaveniDuvod: (posledniRozhodnuti === 'nedostavili_se' ? 'bezpredmetna' : 'zpetvzeti') as
      | 'zpetvzeti'
      | 'bezpredmetna',
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <Link href="/dashboard/zapis/zadosti" className="text-sm text-gray-400 hover:text-gray-600">
          ← Zpět na seznam
        </Link>
        <div className="flex items-center justify-between mt-1 flex-wrap gap-2">
          <h1 className="text-2xl font-semibold text-gray-900">
            {app.dite_jmeno} {app.dite_prijmeni}
          </h1>
          <span className={`portal-pill portal-pill-${STAV_VARIANT[app.stav as EnrollmentStav]}`}>
            {STAV_LABELS[app.stav as EnrollmentStav]}
          </span>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          {app.typ === 'zapis' ? 'Zápis' : 'Přestup'} · nar. {formatDate(app.datum_narozeni)}
          {app.registracni_cislo && <> · registrační číslo <strong className="tabular-nums">{app.registracni_cislo}</strong></>}
          {app.spis_id && (
            <>
              {' · '}
              <Link href={`/dashboard/spisovka/spisy/${app.spis_id}`} className="text-orange-600 hover:underline">
                eSSL spis
              </Link>
            </>
          )}
        </p>
      </div>

      {/* Rozhodnutí */}
      {cekaNaZverejneni && (
        <p className="text-sm text-gray-500">
          Přijetí a nepřijetí se vydává všem najednou na stránce{' '}
          <Link href="/dashboard/zapis/vysledky" className="text-orange-600 hover:underline">Výsledky</Link>.
          Odklad a další možnosti níže rodič uvidí hned.
        </p>
      )}
      <DecisionForm applicationId={app.id} dostupneRozhodnuti={akce} />
      {rizeni?.protokolAt && (
        <a href={`/dashboard/zapis/${app.id}/vypis-bodu`} className="inline-block text-sm text-orange-600 hover:underline">
          Výpis bodů dítěte pro nahlížení do spisu (PDF)
        </a>
      )}

      {/* Dokumenty ke stažení — dle výsledku rozhodnutí (director-only) */}
      <DokumentyPanel applicationId={app.id} nabidka={dokumenty} prefill={dokumentyPrefill} />

      {/* Nápověda k odkladu — legislativní práh */}
      {(app.melo_odklad || app.vekova_kategorie === 'po_odkladu' || app.vyzaduje_ppp) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-2">
          <h2 className="text-sm font-semibold text-amber-900 uppercase tracking-wide">
            Věková klasifikace / odklad
          </h2>
          <Radek
            label="Kategorie"
            value={
              app.vekova_kategorie
                ? VEKOVA_KATEGORIE_LABELS[app.vekova_kategorie as EnrollmentVekovaKategorie]
                : '—'
            }
          />
          {app.melo_odklad && (
            <Radek
              label="Režim odkladu"
              value={
                app.odklad_rezim === 'novy'
                  ? 'Nová pravidla — vyžaduje specialistu/klin. psychologa'
                  : app.odklad_rezim === 'stary'
                  ? 'Stará pravidla — stačí pediatr'
                  : '—'
              }
            />
          )}
          {app.vyzaduje_ppp && <Radek label="Vyžaduje" value="Doporučení PPP/SPC" />}
          {app.vyzaduje_lekare && <Radek label="Vyžaduje" value="Doporučení odborného lékaře" />}
          {app.vyzaduje_specialistu && <Radek label="Vyžaduje" value="Doporučení specialisty / klin. psychologa" />}
          <Radek
            label="Doklad PPP"
            value={app.odklad_ppp_stav === 'prijato' ? 'Přijato' : 'Nedodáno'}
          />
          <Radek
            label="Doklad lékař"
            value={app.odklad_lekar_stav === 'prijato' ? 'Přijato' : 'Nedodáno'}
          />
        </div>
      )}

      {/* Dítě */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">Dítě</h2>
        <Radek label="Rodné číslo" value={app.rodne_cislo} />
        <Radek label="Místo narození" value={app.misto_narozeni} />
        <Radek label="Státní občanství" value={app.statni_obcanstvi} />
        <Radek label="Pohlaví" value={app.pohlavi} />
        <Radek
          label="Trvalé bydliště"
          value={`${app.dite_trvale_bydliste_ulice ? app.dite_trvale_bydliste_ulice + ' ' : ''}${app.dite_trvale_bydliste_cislo}, ${app.dite_trvale_bydliste_psc} ${app.dite_trvale_bydliste_obec}`}
        />
        {app.dite_bydli_jinde && (
          <Radek
            label="Kontaktní adresa"
            value={`${app.dite_kontaktni_adresa_ulice ? app.dite_kontaktni_adresa_ulice + ' ' : ''}${app.dite_kontaktni_adresa_cislo}, ${app.dite_kontaktni_adresa_psc} ${app.dite_kontaktni_adresa_obec}`}
          />
        )}
        <Radek label="Zdravotní pojišťovna" value={app.zdravotni_pojistovna} />
        <Radek label="Lékař" value={app.lekar} />
        <Radek label="Zdravotní omezení" value={app.zdravotni_omezeni} />
        <Radek label="Specifické potřeby" value={app.specificke_potreby} />
        <Radek label="Budoucí ročník" value={app.budouci_rocnik} />
        {app.typ !== 'prestup' && skolaRadek('Mateřská škola', 'A00', app.dosavadni_skola)}
        {app.typ === 'zapis' && (
          <SpadovaSkolaEditor applicationId={app.id} text={spadovaText} navrh={spadovaNavrh.map((s) => ({ izo: s.izo, nazev: s.nazev }))} />
        )}
        <Radek label="Další informace" value={app.dalsi_informace} />
      </div>

      {/* Přestup-specifické */}
      {app.typ === 'prestup' && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">Přestup</h2>
          <Radek label="K datu" value={formatDate(app.prestup_k_datu)} />
          {skolaRadek('Současná škola', 'B00', app.soucasna_skola)}
          <Radek label="Současná třída" value={app.soucasna_trida} />
          <Radek label="Individuální vzdělávání" value={app.individualni_vzdelavani ? 'Ano' : 'Ne'} />
          <Radek label="Doporučení" value={app.prestup_doporuceni_stav} />
        </div>
      )}

      {/* Zástupci */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">Zákonní zástupci</h2>
        {owner && (
          <div className="mb-3">
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Vlastník žádosti</p>
            <Radek label="Jméno" value={`${owner.first_name ?? ''} ${owner.last_name ?? ''}`} />
            <Radek label="Vztah" value={owner.pribuzensky_vztah} />
            <Radek label="E-mail" value={owner.email} />
            <Radek label="Telefon" value={owner.telefon} />
          </div>
        )}
        {app.druhy_zastupce_duvod && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1">
            <Radek label="Druhý zástupce nepozván — prohlášení žadatele" value={druhyZastupceDuvodLabel(app.druhy_zastupce_duvod)} />
          </div>
        )}
        {coGuardians.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Spoluzástupci</p>
            {coGuardians.map((g) => (
              <div key={g.id} className="mb-2">
                <Radek label="Jméno" value={`${g.first_name ?? ''} ${g.last_name ?? ''}`.trim() || g.email} />
                <Radek label="E-mail" value={g.email} />
                <Radek label="Stav pozvánky" value={g.stav} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Historie rozhodnutí */}
      {decisions.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">Historie rozhodnutí</h2>
          <div className="space-y-2">
            {decisions.map((d) => (
              <div key={d.id} className="text-sm border-b border-gray-50 last:border-0 py-2">
                <div className="flex justify-between">
                  <span className="font-medium text-gray-900">
                    {ROZHODNUTI_LABELS[d.rozhodnuti as keyof typeof ROZHODNUTI_LABELS] ?? d.rozhodnuti}
                  </span>
                  <span className="text-gray-400">{formatDate(d.created_at)}</span>
                </div>
                {d.duvod && <p className="text-gray-500 mt-0.5">{d.duvod}</p>}
                {d.datum_nastupu && (
                  <p className="text-gray-500 mt-0.5">
                    Nástup: {formatDate(d.datum_nastupu)}
                    {d.cilovy_school_year && ` (${d.cilovy_school_year})`}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

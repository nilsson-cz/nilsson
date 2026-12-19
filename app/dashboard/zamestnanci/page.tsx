/**
 * app/dashboard/zamestnanci/page.tsx
 * Server Component — director-only modul Zaměstnanci (TRD F1 §7.2).
 * Seznam nástupů (jméno vede na detail, N3) + pozvání nového zaměstnance + odkaz na texty
 * k dotazníku (N2) + stav osobních údajů zaměstnanců a formuláře pro účetní (N4).
 * Plná záložka Zaměstnanci přibude v F2.
 */

import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniNastup, jeStavNastupu, STAV_NASTUPU_BARVA, STAV_NASTUPU_LABEL } from '@/lib/zamestnanci/nastup'
import { popisZmen } from '@/lib/zamestnanci/dotaznik'
import { jeAktivniZamestnanec } from '@/lib/role'
import PozvatForm from './_components/PozvatForm'
import NastupAkce from './_components/NastupAkce'

export const metadata = { title: 'Zaměstnanci — IS Nilsson' }
export const dynamic = 'force-dynamic'

/** Server Component se renderuje na požadavek (force-dynamic) → „teď" je čas požadavku. */
function vyprsela(iso: string): boolean {
  return new Date(iso).getTime() < Date.now()
}

function datum(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' }) : '—'
}

export default async function ZamestnanciPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('staff').select('role').eq('user_id', user!.id).maybeSingle()

  if (me?.role !== 'director') {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">Zaměstnanci</h1>
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
          Tato sekce je dostupná pouze pro ředitele.
        </div>
      </div>
    )
  }

  const { data: nastaveni } = await supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle()
  const chybiTexty = !nastaveni?.prohlaseni_md?.trim() || !nastaveni?.gdpr_md?.trim()

  const { data: nastupy, error } = await supabase
    .from('zamestnanec_nastup')
    .select('id, jmeno, prijmeni, email, pozice_popis, planovany_nastup, stav, pozvanka_plati_do, pozvanka_odeslana_at, user_id, created_at')
    .order('created_at', { ascending: false })
    .limit(200)

  const [{ data: zamestnanci }, { data: osobni }, { data: zmeny }] = await Promise.all([
    supabase.from('staff').select('id, first_name, last_name, employment_end').order('last_name'),
    supabase.from('staff_osobni_udaje').select('staff_id, formular_vydan_at'),
    supabase.from('staff_osobni_udaje_zmeny').select('staff_id, zmeneno_at, zmeny').order('zmeneno_at', { ascending: false }).limit(500),
  ])
  const osobniMapa = new Map((osobni ?? []).map((o) => [o.staff_id, o.formular_vydan_at]))
  const posledniZmena = new Map<string, { kdy: string; pole: string }>()
  for (const z of zmeny ?? []) {
    if (posledniZmena.has(z.staff_id)) continue
    const klice = z.zmeny && typeof z.zmeny === 'object' && !Array.isArray(z.zmeny) ? Object.keys(z.zmeny) : []
    posledniZmena.set(z.staff_id, { kdy: z.zmeneno_at, pole: popisZmen(klice) })
  }
  const prehledOsobnich: OsobniRadek[] = (zamestnanci ?? [])
    .filter((z) => jeAktivniZamestnanec(z.employment_end))
    .map((z) => {
      const vyplneno = osobniMapa.has(z.id)
      const vydan = osobniMapa.get(z.id) ?? null
      const zmena = posledniZmena.get(z.id) ?? null
      return {
        id: z.id, jmeno: `${z.last_name} ${z.first_name}`, vyplneno, vydan, zmena,
        zastaral: vyplneno && (!vydan || (!!zmena && new Date(zmena.kdy) > new Date(vydan))),
      }
    })

  const radky = (nastupy ?? []).filter((n) => jeStavNastupu(n.stav))
  const aktivni = radky.filter((n) => jeAktivniNastup(n.stav))
  const uzavrene = radky.filter((n) => !jeAktivniNastup(n.stav))

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Zaměstnanci</h1>
          <Link href="/dashboard/zamestnanci/nastaveni" className="text-sm text-gray-600 dark:text-gray-400 hover:underline">
            Texty k dotazníku
          </Link>
        </div>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Nástup nového zaměstnance: pozvánka e-mailem → osobní dotazník → schválení.
        </p>
      </div>

      {chybiTexty && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Chybí texty prohlášení a informace o zpracování osobních údajů — bez nich nový zaměstnanec dotazník
          neodešle. <Link href="/dashboard/zamestnanci/nastaveni" className="underline">Doplnit</Link>
        </div>
      )}

      <section className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">Pozvat nového zaměstnance</h2>
        <PozvatForm />
      </section>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Nástupy se nepodařilo načíst: {error.message}
        </div>
      )}

      <Tabulka nadpis="Probíhající nástupy" radky={aktivni} prazdno="Žádný probíhající nástup." akce />
      {uzavrene.length > 0 && <Tabulka nadpis="Uzavřené" radky={uzavrene} prazdno="" />}

      <OsobniUdaje radky={prehledOsobnich} />
    </div>
  )
}

type OsobniRadek = {
  id: string
  jmeno: string
  vyplneno: boolean
  vydan: string | null
  zmena: { kdy: string; pole: string } | null
  zastaral: boolean
}

function OsobniUdaje({ radky }: { radky: OsobniRadek[] }) {
  const kVytisteni = radky.filter((r) => r.zastaral).length
  return (
    <section id="osobni-udaje" className="scroll-mt-4">
      <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Osobní údaje zaměstnanců</h2>
      <p className="mt-0.5 mb-2 text-sm text-gray-500 dark:text-gray-400">
        Zaměstnanci si údaje opravují v Můj profil. Po změně vytiskněte nový formulář a předejte ho účetní.
        {kVytisteni > 0 && <span className="text-amber-700"> K vytištění: {kVytisteni}.</span>}
      </p>
      <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800/50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">Zaměstnanec</th>
              <th className="px-3 py-2">Poslední změna</th>
              <th className="px-3 py-2">Formulář pro účetní</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {radky.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="px-3 py-2 font-medium text-gray-900 dark:text-gray-100">{r.jmeno}</td>
                <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                  {!r.vyplneno ? <span className="text-gray-400">nevyplněno</span>
                    : r.zmena ? <>{datum(r.zmena.kdy)}<div className="text-xs text-gray-500">{r.zmena.pole}</div></>
                    : '—'}
                </td>
                <td className="px-3 py-2">
                  {r.vyplneno && (
                    <div className="flex flex-wrap items-center gap-2">
                      {r.zastaral
                        ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">{r.vydan ? 'zastaral' : 'nevytištěn'}</span>
                        : <span className="text-xs text-gray-500">vytištěn {datum(r.vydan)}</span>}
                      <a href={`/dashboard/zamestnanci/osobni/${r.id}/formular`} target="_blank" rel="noopener"
                        className="text-xs text-gray-700 dark:text-gray-300 underline hover:no-underline">PDF</a>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

type Radek = {
  id: string
  jmeno: string
  prijmeni: string
  email: string
  pozice_popis: string | null
  planovany_nastup: string | null
  stav: string
  pozvanka_plati_do: string
  pozvanka_odeslana_at: string | null
  user_id: string | null
}

function Tabulka({ nadpis, radky, prazdno, akce = false }: {
  nadpis: string
  radky: Radek[]
  prazdno: string
  akce?: boolean
}) {
  return (
    <section>
      <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">{nadpis}</h2>
      {radky.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 dark:border-gray-700 py-8 text-center text-sm text-gray-500">
          {prazdno}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800/50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">Jméno</th>
                <th className="px-3 py-2">Pozice</th>
                <th className="px-3 py-2">Nástup</th>
                <th className="px-3 py-2">Stav</th>
                <th className="px-3 py-2">Pozvánka</th>
                {akce && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {radky.map((n) => {
                const stav = jeStavNastupu(n.stav) ? n.stav : 'pozvan'
                const propadla = !n.user_id && vyprsela(n.pozvanka_plati_do)
                return (
                  <tr key={n.id} className="align-top">
                    <td className="px-3 py-2">
                      <Link href={`/dashboard/zamestnanci/nastup/${n.id}`} className="font-medium text-gray-900 dark:text-gray-100 hover:underline">
                        {n.prijmeni} {n.jmeno}
                      </Link>
                      <div className="text-xs text-gray-500">{n.email}</div>
                    </td>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{n.pozice_popis ?? '—'}</td>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{datum(n.planovany_nastup)}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STAV_NASTUPU_BARVA[stav]}`}>
                        {STAV_NASTUPU_LABEL[stav]}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-500">
                      {n.user_id ? (
                        'otevřena'
                      ) : (
                        <>
                          {n.pozvanka_odeslana_at ? `odeslána ${datum(n.pozvanka_odeslana_at)}` : 'neodeslána'}
                          <br />
                          <span className={propadla ? 'text-red-600 font-medium' : ''}>
                            {propadla ? 'platnost vypršela' : `platí do ${datum(n.pozvanka_plati_do)}`}
                          </span>
                        </>
                      )}
                    </td>
                    {akce && (
                      <td className="px-3 py-2 text-right">
                        <NastupAkce id={n.id} lzePoslatZnovu={!n.user_id} />
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

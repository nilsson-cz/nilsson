/**
 * app/dashboard/pravidla/sprava/verze/[verzeId]/page.tsx
 * Detail verze: metadata, stav pro QR, stažení s QR, potvrzení, úprava nezamčené verze.
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reditel } from '@/lib/pravidla/auth'
import { jmeno, verzeTxt, type StavRadek } from '@/lib/pravidla/data'
import { stavVerze } from '@/lib/pravidla/stav-verze'
import { datumCz, jeUuid, ROLE_LABEL } from '@/lib/pravidla/vstup'
import { formatKod } from '@/lib/overeni-kod'
import { dnesPraha } from '@/lib/role'
import { VerzeForm } from '../../_components/VerzeForm'
import { PripomenoutTlacitko, SmazatVerziTlacitko, ZverejneniTlacitko } from '../../_components/VerzeAkce'
import { PapiroveForm } from '../../_components/PapiroveForm'
import { KvizEditor } from '../../_components/KvizEditor'
import { RodiceSekce } from '../../_components/RodiceSekce'
import type { Otazka, ZdrojOtazky } from '@/lib/pravidla/kviz'

export const metadata = { title: 'Verze — Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

const karta = 'rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900'

function casCz(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', { timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Radek({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-1.5">
      <dt className="w-40 shrink-0 text-sm text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-900 dark:text-stone-100">{children}</dd>
    </div>
  )
}

const STAV_TEXT = {
  aktualni: { t: 'Platná (aktuální) verze', c: 'bg-teal-50 text-teal-800 border-teal-200' },
  budouci: { t: 'Připravená — zatím neúčinná', c: 'bg-amber-50 text-amber-800 border-amber-200' },
  nahrazena: { t: 'Nahrazená novější verzí', c: 'bg-gray-50 text-gray-700 border-gray-200' },
  zruseno: { t: 'Dokument je zrušen', c: 'bg-red-50 text-red-800 border-red-200' },
} as const

// Návrh otázek přes AI (K3) běží jako server action této stránky a čte celé PDF.
export const maxDuration = 120

export default async function VerzePage({ params }: { params: Promise<{ verzeId: string }> }) {
  const { verzeId } = await params
  if (!jeUuid(verzeId)) notFound()
  const ja = await reditel()
  if (!ja) notFound()
  const dnes = dnesPraha()

  const { data: v } = await ja.supabase.from('pravidla_verze').select('*').eq('id', verzeId).maybeSingle()
  if (!v) notFound()

  const [{ data: d }, { data: sourozenci }, { data: potvrzeni }, { data: stavRadky }, { data: lide }, { data: logRadky }] = await Promise.all([
    ja.supabase.from('pravidla_dokument').select('id, nazev, zruseno_k, pro_rodice').eq('id', v.dokument_id).maybeSingle(),
    ja.supabase.from('pravidla_verze').select('id, major, minor, platnost_od').eq('dokument_id', v.dokument_id),
    ja.supabase
      .from('pravidla_potvrzeni')
      .select('id, staff_id, jmeno_rucne, funkce_rucne, potvrzeno_at, zpusob, bez_scrollu, poznamka, cyklus_od, kviz')
      .eq('verze_id', v.id)
      .order('potvrzeno_at'),
    ja.supabase.rpc('pravidla_stav', {}),
    ja.supabase.from('staff').select('id, first_name, last_name, employment_end').order('last_name'),
    ja.supabase
      .from('pravidla_notifikace_log')
      .select('typ, staff_id, klic, kanal, verze_id, odeslano_at')
      .eq('dokument_id', v.dokument_id)
      .order('odeslano_at', { ascending: false }),
  ])
  if (!d) notFound()

  // Kontrolní otázky (F3) patří k hlavní verzi; drobná verze odkazuje na X.0.
  const hlavniVerze = (sourozenci ?? []).find((x) => x.major === v.major && x.minor === 0)
  const verzeRady = (sourozenci ?? []).filter((x) => x.major === v.major).map((x) => x.id)
  const [{ data: otazkyRadky }, { data: potvrzeniRady }] = await Promise.all([
    v.minor === 0
      ? ja.supabase.from('pravidla_otazka').select('text, moznosti, spravna, vysvetleni, zdroj').eq('verze_id', v.id).order('poradi')
      : Promise.resolve({ data: [] }),
    ja.supabase.from('pravidla_potvrzeni').select('kviz').in('verze_id', verzeRady),
  ])
  const otazky: Otazka[] = (otazkyRadky ?? []).map((o) => ({ ...o, zdroj: o.zdroj as ZdrojOtazky }))
  const sKvizem = (potvrzeniRady ?? []).filter((p) => p.kviz !== null).length
  const bezKvizu = (potvrzeniRady ?? []).length - sKvizem

  const stav = stavVerze(v, sourozenci ?? [], d.zruseno_k, dnes)
  const posledniMajor = Math.max(...(sourozenci ?? []).map((s) => s.major))
  const jeAktualniRada = v.major === posledniMajor
  const podleId = new Map((lide ?? []).map((s) => [s.id, s]))
  const cekaji = ((stavRadky ?? []) as StavRadek[])
    .filter((r) => r.dokument_id === v.dokument_id && (r.stav === 'ceka' || r.stav === 'po_lhute'))
    .sort((a, b) => jmeno(podleId.get(a.staff_id)).localeCompare(jmeno(podleId.get(b.staff_id)), 'cs'))

  // Kdo už má aktuální povinnost splněnou: lidé s účtem podle pravidla_stav
  // (zohledňuje cyklus přeškolení), ostatní podle potvrzení v aktuálním cyklu.
  const radyDokumentu = ((stavRadky ?? []) as StavRadek[]).filter((r) => r.dokument_id === v.dokument_id)
  const aktualniCyklus = radyDokumentu[0]?.cyklus_od ?? null
  const sUctem = new Set(radyDokumentu.map((r) => r.staff_id))
  const potvrdiliRadu = new Set(radyDokumentu.filter((r) => r.stav === 'potvrzeno' && r.major === v.major).map((r) => r.staff_id))
  for (const p of potvrzeni ?? [])
    if (p.staff_id && !sUctem.has(p.staff_id) && (p.cyklus_od ?? null) === aktualniCyklus) potvrdiliRadu.add(p.staff_id)
  const lidePapir = (lide ?? [])
    .filter((l) => !l.employment_end || l.employment_end >= dnes)
    .map((l) => ({ id: l.id, jmeno: jmeno(l), potvrdil: potvrdiliRadu.has(l.id) }))

  // Upozornění (F2): log k hlavní verzi této verze + ruční připomínky k dokumentu.
  const hlavniId = (sourozenci ?? []).find((x) => x.major === v.major && x.minor === 0)?.id
  const upozorneni = (logRadky ?? []).filter(
    (l) => (hlavniId && l.verze_id === hlavniId) || (jeAktualniRada && l.klic.startsWith('rucne:')),
  )
  const kanaly = { discord: 0, email: 0, zadny: 0 }
  for (const l of upozorneni) kanaly[l.kanal as keyof typeof kanaly]++
  const bezKontaktu = [...new Set(upozorneni.filter((l) => l.kanal === 'zadny').map((l) => l.staff_id))]
  const posledniPripominka = upozorneni.find((l) => l.typ === 'pred_lhutou' || l.typ === 'po_lhute')?.odeslano_at

  const vychozi = {
    vyzaduje_potvrzeni: v.vyzaduje_potvrzeni,
    oznaceni: v.oznaceni ?? '',
    cj: v.cj ?? '',
    platnost_od: v.platnost_od,
    schvalil: v.schvalil ?? '',
    popis_zmen: v.popis_zmen,
    lhuta_dni: String(v.lhuta_dni),
    cilove_role: v.cilove_role ?? [],
    priorita: v.priorita,
    zverejnit_web: v.zverejnit_web,
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <Link href={`/dashboard/pravidla/sprava/${d.id}`} className="text-sm text-gray-500 hover:underline">
          ← {d.nazev}
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-stone-100">
          {d.nazev} — verze {verzeTxt(v)}
        </h1>
      </div>

      <div className={`rounded-xl border p-3 text-sm ${STAV_TEXT[stav.stav].c}`}>
        <strong>{STAV_TEXT[stav.stav].t}</strong>
        {stav.stav === 'aktualni' && stav.nastupce && ` · od ${datumCz(stav.nastupce.platnost_od)} ji nahradí verze ${verzeTxt(stav.nastupce)}`}
        {stav.stav === 'nahrazena' && stav.ucinna && ` · platí verze ${verzeTxt(stav.ucinna)} od ${datumCz(stav.ucinna.platnost_od)}`}
      </div>

      <section className={karta}>
        <dl className="divide-y divide-gray-100 dark:divide-stone-800">
          <Radek label="Platnost od">{datumCz(v.platnost_od)}</Radek>
          {v.oznaceni && <Radek label="Označení">{v.oznaceni}</Radek>}
          {v.cj && <Radek label="Č. j.">{v.cj}</Radek>}
          {v.schvalil && <Radek label="Schválil / projednáno">{v.schvalil}</Radek>}
          <Radek label="Popis změn">
            <span className="whitespace-pre-line">{v.popis_zmen}</span>
          </Radek>
          <Radek label="Určeno">
            {v.cilove_role?.length ? v.cilove_role.map((r) => ROLE_LABEL[r] ?? r).join(', ') : 'všem zaměstnancům'}
          </Radek>
          <Radek label="Potvrzení">
            {v.vyzaduje_potvrzeni ? `vyžaduje, lhůta ${v.lhuta_dni} dní od nahrání` : 'drobná oprava — platí potvrzení verze ' + v.major + '.0'}
            {v.priorita && ' · prioritní pro nováčky'}
          </Radek>
          <Radek label="PDF">
            {v.pocet_stran} str. · {(v.velikost_b / 1024 / 1024).toFixed(1)} MB · nahráno {casCz(v.nahrano_at)}
          </Radek>
          <Radek label="Ověřovací kód">
            <Link href={`/overeni/${formatKod(v.kod)}`} className="font-mono text-teal-700 hover:underline dark:text-teal-400" target="_blank">
              {formatKod(v.kod)}
            </Link>
          </Radek>
          <Radek label="Zveřejnění">{v.zverejnit_web ? 'na webu (PDF z QR pro kohokoli)' : 'interní (PDF jen po přihlášení)'}</Radek>
          <Radek label="Zamčení">{v.zamceno_at ? `zamčeno ${casCz(v.zamceno_at)} — oprava = nová verze` : 'nezamčeno, lze upravit'}</Radek>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-stone-800">
          <a
            href={`/api/pravidla/verze/${v.id}/pdf`}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
          >
            Stáhnout PDF s QR
          </a>
          <a
            href={`/api/pravidla/verze/${v.id}/pdf?varianta=zaznam`}
            className="rounded-lg border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400"
          >
            PDF se Záznamem o seznámení
          </a>
          <ZverejneniTlacitko verzeId={v.id} zverejneno={v.zverejnit_web} />
          {!v.zamceno_at && <SmazatVerziTlacitko verzeId={v.id} dokumentId={d.id} />}
        </div>
      </section>

      <section className={`${karta} space-y-3`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Kontrolní otázky</h2>
        {v.minor === 0 ? (
          <>
            <KvizEditor verzeId={v.id} otazky={otazky} />
            {sKvizem + bezKvizu > 0 && (
              <p className="text-xs text-gray-500">
                Verzi {v.major}.x zatím potvrdilo {sKvizem + bezKvizu}: s kvízem {sKvizem}, bez kvízu {bezKvizu}. Kdo už potvrdil, má
                uložené otázky, na které odpovídal — změna platí pro další potvrzení.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-gray-500">
            Otázky patří k hlavní verzi{' '}
            {hlavniVerze ? (
              <Link href={`/dashboard/pravidla/sprava/verze/${hlavniVerze.id}`} className="text-teal-700 underline dark:text-teal-400">
                {v.major}.0
              </Link>
            ) : (
              `${v.major}.0`
            )}
            .
          </p>
        )}
      </section>

      <section className={`${karta} space-y-2`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Potvrdili tuto verzi ({potvrzeni?.length ?? 0})</h2>
        {potvrzeni?.length ? (
          <ul className="divide-y divide-gray-100 text-sm dark:divide-stone-800">
            {potvrzeni.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>
                  {p.staff_id ? jmeno(podleId.get(p.staff_id)) : `${p.jmeno_rucne}${p.funkce_rucne ? ` (${p.funkce_rucne})` : ''}`}
                </span>
                <span className="text-gray-500">
                  {casCz(p.potvrzeno_at)} · {p.zpusob === 'papirove' ? 'papírově' : 'v Nilssonu'}
                  {p.kviz !== null && ' · kvíz ✓'}
                  {p.bez_scrollu && ' · bez scrollu'}
                  {p.cyklus_od && ` · přeškolení ${datumCz(p.cyklus_od)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">Zatím nikdo.</p>
        )}
        {jeAktualniRada && cekaji.length > 0 && (
          <div className="border-t border-gray-100 pt-2 dark:border-stone-800">
            <h3 className="mb-1 text-xs font-semibold uppercase text-gray-500">Ještě nepotvrdili ({cekaji.length})</h3>
            <ul className="text-sm">
              {cekaji.map((r) => (
                <li key={r.staff_id} className="flex justify-between py-0.5">
                  <span>{jmeno(podleId.get(r.staff_id))}</span>
                  <span className={r.stav === 'po_lhute' ? 'text-red-600' : 'text-gray-500'}>
                    {r.stav === 'po_lhute' ? `po lhůtě (do ${datumCz(r.lhuta_do)})` : `do ${datumCz(r.lhuta_do)}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {(upozorneni.length > 0 || (jeAktualniRada && cekaji.length > 0)) && (
        <section className={`${karta} space-y-2`}>
          <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Upozornění</h2>
          {upozorneni.length ? (
            <p className="text-sm text-gray-600 dark:text-stone-400">
              Odesláno {upozorneni.length} upozornění · Discord {kanaly.discord} · e-mail {kanaly.email}
              {posledniPripominka && ` · poslední připomínka ${casCz(posledniPripominka)}`}
            </p>
          ) : (
            <p className="text-sm text-gray-500">Zatím nic neodešlo.</p>
          )}
          {bezKontaktu.length > 0 && (
            <p className="text-sm text-red-700 dark:text-red-400">
              Nepodařilo se doručit (chybí Discord i e-mail): {bezKontaktu.map((id) => jmeno(podleId.get(id))).join(', ')}
            </p>
          )}
          {jeAktualniRada && cekaji.length > 0 && <PripomenoutTlacitko dokumentId={v.dokument_id} pocet={cekaji.length} />}
        </section>
      )}

      <section className={`${karta} space-y-3`}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Zapsat papírové potvrzení</h2>
        <p className="text-xs text-gray-500">
          Pro lidi bez účtu v Nilssonu a pro dřívější seznámení podle podepsané listiny. Zápis verzi zamkne.
        </p>
        <PapiroveForm verzeId={v.id} lide={lidePapir} dnes={dnes} />
      </section>

      {d.pro_rodice && (
        <RodiceSekce supabase={ja.supabase} dokumentId={d.id} verzeId={v.id} major={v.major} verzeRady={verzeRady} dnes={dnes} />
      )}

      {!v.zamceno_at && (
        <section className={`${karta} space-y-3`}>
          <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Upravit verzi</h2>
          <p className="text-xs text-gray-500">Číslo verze se úpravou nemění. Po prvním potvrzení se verze zamkne.</p>
          <VerzeForm rezim="uprava" dokumentId={d.id} verzeId={v.id} cislo={v} vychozi={vychozi} dnes={dnes} />
        </section>
      )}
    </div>
  )
}

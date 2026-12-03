import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { dnesPraha, jeReditel, nactiLidi, nactiVolno } from '@/lib/duvera/data'
import { STAV_LABEL, TEMA_LABEL, TYP_LABEL, type Stav, type Tema } from '@/lib/duvera/ctenar-data'
import { datumPraha, skolniDnyOd } from '@/lib/duvera/lhuty'
import { souhrnStatistiky } from '@/lib/duvera/statistika'
import { potvrzeniZavazku } from '@/lib/duvera/zavazek'
import { KontrolaForm } from '../KontrolaForm'
import { NastaveniForm } from './NastaveniForm'
import { FotkyForm } from './FotkyForm'
import { fotkyProNastaveni } from '@/lib/duvera/fotky'

// Ředitelský přehled schránky důvěry (PRD D9, TRD §2.5, F2): JEN metadata —
// bez obsahu, bez třídy, bez vyloučených. Podněty, kde je ředitel vyloučen,
// RPC duvera_prehled() vůbec nevrátí. Pod /dashboard/duvera kvůli cookie
// opětovného ověření (nastavení mění, kdo bude číst budoucí podněty).

export const metadata = { title: 'Přehled | Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

function d(iso: string | null): string {
  if (!iso) return '—'
  const [y, m, den] = iso.slice(0, 10).split('-')
  return `${Number(den)}. ${Number(m)}. ${y}`
}

const bunka = 'px-3 py-2 text-sm'

export default async function PrehledPage() {
  const ja = await requireDuveraOvereni('/dashboard/duvera/prehled')
  const admin = createSupabaseAdmin()
  if (!(await jeReditel(admin, ja.staffId))) notFound()

  const supabase = await createSupabaseServerClient()
  const dnes = dnesPraha()
  const [{ data: radky }, { data: statRadky }, { data: kontroly }, { data: nast }, lide] = await Promise.all([
    supabase.rpc('duvera_prehled'),
    supabase.rpc('duvera_statistika'),
    admin.from('duvera_kontrola').select('datum, staff_id, pocet_listku, poznamka, druha_osoba').order('datum', { ascending: false }).limit(10),
    admin.from('duvera_nastaveni').select('*').maybeSingle(),
    nactiLidi(admin),
  ])
  const podnety = radky ?? []

  // Statistika za posledních 12 měsíců (včetně anonymizovaných podnětů).
  const odMesice = new Date(`${dnes}T12:00:00Z`)
  odMesice.setUTCMonth(odMesice.getUTCMonth() - 11)
  const stat = souhrnStatistiky(statRadky ?? [], odMesice.toISOString().slice(0, 10))

  const nejstarsi = podnety.map((p) => p.ceka_od).filter((x): x is string => Boolean(x)).sort()[0]
  const volno = nejstarsi ? await nactiVolno(admin, datumPraha(nejstarsi)) : new Set<string>()
  const jmeno = new Map(lide.vsichni.map((z) => [z.id, z.jmeno]))
  const ctenariSchranky = [...new Set([...lide.metodici, ...lide.uzkySeznam, ...lide.nahradnici])]
  const [fotky, zavazky] = await Promise.all([
    fotkyProNastaveni(admin, lide.uzkySeznam),
    potvrzeniZavazku(admin, ctenariSchranky),
  ])
  const bezZavazku = ctenariSchranky.filter((id) => !zavazky.has(id))

  const otevrene = podnety.filter((p) => p.stav !== 'uzavreno')
  const cekajici = otevrene.filter((p) => p.ceka_na_skolu)
  const posledniKontrola = kontroly?.[0]?.datum ?? null
  const dnyOdKontroly = posledniKontrola ? skolniDnyOd(posledniKontrola, dnes, new Set()) : null

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <Link href="/dashboard/sprava-skoly" className="text-sm text-gray-500 hover:underline">← Správa školy</Link>
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Schránka důvěry — přehled</h1>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-stone-400">
          Jen metadata: kdy podnět přišel, kdo ho řeší a zda se odpovědělo. Obsah a třída zde nejsou (PRD D9).
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
          <p className="text-xs text-gray-500">Otevřené podněty</p>
          <p className="text-2xl font-semibold">{otevrene.length}</p>
        </div>
        <div className={`rounded-xl border p-4 ${cekajici.length ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40' : 'border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900'}`}>
          <p className="text-xs text-gray-500">Čeká na odpověď školy</p>
          <p className="text-2xl font-semibold">{cekajici.length}</p>
        </div>
        <div className={`rounded-xl border p-4 ${dnyOdKontroly === null || dnyOdKontroly > 5 ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40' : 'border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900'}`}>
          <p className="text-xs text-gray-500">Poslední vybrání schránky</p>
          <p className="text-2xl font-semibold">{posledniKontrola ? d(posledniKontrola) : 'nikdy'}</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900">
        <table className="w-full text-left">
          <thead className="border-b border-gray-200 text-xs text-gray-500 dark:border-stone-700">
            <tr>
              <th className={bunka}>Přijato</th><th className={bunka}>Zdroj</th><th className={bunka}>Pisatel</th>
              <th className={bunka}>Téma</th><th className={bunka}>Řeší</th><th className={bunka}>Stav</th><th className={bunka}>Reakce</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
            {podnety.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-gray-500">Zatím žádné podněty.</td></tr>
            )}
            {podnety.map((p) => {
              const dny = p.ceka_od ? skolniDnyOd(datumPraha(p.ceka_od), dnes, volno) : 0
              return (
                <tr key={p.id}>
                  <td className={bunka}>{d(p.prijato_datum)}</td>
                  <td className={bunka}>{p.zdroj === 'papir' ? 'papír' : 'web'}</td>
                  <td className={bunka}>{TYP_LABEL[p.typ_pisatele] ?? p.typ_pisatele}</td>
                  <td className={bunka}>{p.tema ? TEMA_LABEL[p.tema as Tema] : '—'}</td>
                  <td className={bunka}>
                    {p.resitel ?? '—'}
                    {p.pocet_ctenaru > 1 && <span className="text-gray-400"> +{p.pocet_ctenaru - 1}</span>}
                  </td>
                  <td className={bunka}>
                    {STAV_LABEL[p.stav as Stav] ?? p.stav}
                    {p.uzavreno_datum && <span className="text-gray-400"> {d(p.uzavreno_datum)}</span>}
                  </td>
                  <td className={bunka}>
                    {p.ceka_na_skolu ? (
                      <span className={dny >= 2 ? 'font-medium text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}>
                        čeká {dny} šk. {dny === 1 ? 'den' : dny >= 2 && dny <= 4 ? 'dny' : 'dnů'}
                      </span>
                    ) : p.odpovezeno ? (
                      <span className="text-emerald-700 dark:text-emerald-400">odpovězeno</span>
                    ) : (
                      '—'
                    )}
                    {p.pripominka_stupen === 2 && <span className="ml-1 text-xs text-red-700">⚑ lhůta eskalována</span>}
                    {p.eskalovano && <span className="ml-1 text-xs text-gray-500">přizván další čtenář</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="font-semibold text-gray-900 dark:text-stone-100">Statistika za 12 měsíců</h2>
        <p className="text-xs text-gray-500">
          Včetně podnětů, jejichž obsah už byl po uplynutí doby uchování smazán. Jen počty, bez jmen.
        </p>
        {stat.celkem === 0 ? (
          <p className="text-sm text-gray-500">Zatím žádná data.</p>
        ) : (
          <div className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="mb-1 text-xs font-medium text-gray-500">Po měsících (web / papír)</p>
              <ul className="space-y-0.5">
                {stat.mesice.map((m) => (
                  <li key={m.mesic}>
                    {Number(m.mesic.slice(5, 7))}/{m.mesic.slice(0, 4)}: <strong>{m.celkem}</strong>{' '}
                    <span className="text-gray-400">({m.web} / {m.papir})</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-gray-500">Témata</p>
              <ul className="space-y-0.5">
                {stat.podleTematu.map((t) => (
                  <li key={t.tema ?? '-'}>{t.tema ? TEMA_LABEL[t.tema as Tema] : 'bez tématu'}: <strong>{t.pocet}</strong></li>
                ))}
              </ul>
              <p className="mb-1 mt-3 text-xs font-medium text-gray-500">Pisatelé</p>
              <ul className="space-y-0.5">
                {stat.podleTypu.map((t) => (
                  <li key={t.typ}>{TYP_LABEL[t.typ] ?? t.typ}: <strong>{t.pocet}</strong></li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p>
                <span className="text-xs text-gray-500">Celkem</span><br />
                <strong className="text-xl">{stat.celkem}</strong>
              </p>
              <p>
                <span className="text-xs text-gray-500">Webové podněty s reakcí školy</span><br />
                <strong className="text-xl">
                  {stat.podilOdpovezenoWeb === null ? '—' : `${Math.round(stat.podilOdpovezenoWeb * 100)} %`}
                </strong>
              </p>
              <p>
                <span className="text-xs text-gray-500">Medián do první reakce</span><br />
                <strong className="text-xl">
                  {stat.medianHodinReakce === null
                    ? '—'
                    : stat.medianHodinReakce < 48
                      ? `${Math.round(stat.medianHodinReakce)} h`
                      : `${(stat.medianHodinReakce / 24).toFixed(1).replace('.', ',')} dne`}
                </strong>
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900 dark:text-stone-100">Vybrání fyzické schránky</h2>
          <a href="/dashboard/duvera/plakat" target="_blank" rel="noopener" className="text-sm text-violet-700 hover:underline dark:text-violet-400">
            Plakát s QR kódem (PDF) →
          </a>
        </div>
        <KontrolaForm dnes={dnes} />
        {(kontroly ?? []).length > 0 && (
          <ul className="space-y-1 text-sm text-gray-600 dark:text-stone-400">
            {(kontroly ?? []).map((k, i) => (
              <li key={i}>
                {d(k.datum)} · {jmeno.get(k.staff_id) ?? '?'}
                {k.druha_osoba ? ` + ${k.druha_osoba}` : <span className="text-amber-700 dark:text-amber-400"> (bez druhé osoby)</span>}
                {' '}· lístků: {k.pocet_listku}{k.poznamka ? ` · ${k.poznamka}` : ''}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900 dark:text-stone-100">Závazek mlčenlivosti</h2>
          <Link href="/dashboard/duvera/zavazek" className="text-sm text-violet-700 hover:underline dark:text-violet-400">
            Text závazku a PDF k podpisu →
          </Link>
        </div>
        <p className="text-sm text-gray-500 dark:text-stone-400">
          Každý čtenář závazek potvrdí při prvním vstupu do schránky. Níže jsou metodici, užší seznam a náhradníci.
        </p>
        <ul className="space-y-0.5 text-sm">
          {ctenariSchranky.map((id) => (
            <li key={id} className={zavazky.has(id) ? 'text-gray-700 dark:text-stone-300' : 'text-amber-700 dark:text-amber-400'}>
              {jmeno.get(id) ?? '?'} — {zavazky.has(id) ? `potvrzeno ${d(datumPraha(zavazky.get(id)!))}` : 'zatím nepotvrdil(a)'}
            </li>
          ))}
        </ul>
        {bezZavazku.length > 0 && (
          <p className="text-xs text-gray-500">Kdo nepotvrdil, potvrdí při prvním otevření schránky — dřív podnět nepřečte.</p>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="font-semibold text-gray-900 dark:text-stone-100">Nastavení</h2>
        {lide.metodici.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Nikdo nemá roli metodik prevence. Podněty bez výběru půjdou jen náhradníkům.
          </p>
        )}
        <NastaveniForm
          lide={lide.vsichni.map(({ id, jmeno, popisek }) => ({ id, jmeno, popisek }))}
          vychozi={{
            uzkySeznam: nast?.uzky_seznam ?? [],
            nahradnici: nast?.nahradnici ?? [],
            lhutaPripominka: nast?.lhuta_pripominka_dny ?? 2,
            lhutaEskalace: nast?.lhuta_eskalace_dny ?? 4,
            retenceMesice: nast?.retence_mesice ?? 12,
            maxVyloucenych: nast?.max_vyloucenych ?? 3,
          }}
          aktualniUzky={lide.uzkySeznam}
          aktualniNahradnici={lide.nahradnici}
        />
      </section>
      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="font-semibold text-gray-900 dark:text-stone-100">Fotky v „Komu se svěřit“</h2>
        <p className="text-sm text-gray-500 dark:text-stone-400">
          Dítě pozná člověka spíš podle tváře. Na veřejném formuláři se fotka ukáže jen u toho, kdo v Můj profil
          udělil souhlas s fotkou zaměstnance (staff_media). Fotka se při nahrání zmenší na čtverec 400 × 400 px.
          Seznam odpovídá aktuálnímu užšímu výběru — po změně nastavení obnovte stránku.
        </p>
        <FotkyForm
          lide={lide.uzkySeznam.map((id) => ({ id, jmeno: jmeno.get(id) ?? '?' }))}
          urls={fotky.urls}
          souhlas={fotky.souhlas}
        />
      </section>
    </div>
  )
}

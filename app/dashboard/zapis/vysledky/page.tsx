// app/dashboard/zapis/vysledky/page.tsx
// Pořadí, losování, neveřejné návrhy rozhodnutí a jejich hromadné zveřejnění.

import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { bodyCz, jePotrebaLosovat, kontrolaVztahu, vysledky } from '@/lib/enrollment/komise'
import { STAV_LABELS } from '@/lib/enrollment/types'
import { Hlavicka, JenReditel, Karta, tlacitko, tlacitkoHlavni } from '../_components/prvky'
import { Kapacita, Losovani, Navrh, NavrhnoutVse, Zverejnit } from './_components/Akce'

export const metadata = { title: 'Výsledky zápisu — IS Nilsson' }
export const dynamic = 'force-dynamic'

function datumCz(iso: string): string {
  const [r, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}. ${r}`
}

export default async function VysledkyPage() {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return <JenReditel />

  const rok = aktualniRokZapisu()
  const { rizeni, vsichni, podklady } = await nactiHodnoceni(rok)
  const { kapacita, protokolAt, zverejnenoAt, terminNahlizeni, terminSeznamu } = rizeni
  const v = vysledky(podklady)
  const hodnocene = new Set(podklady.uchazeci.map((u) => u.id))
  const radek = new Map(vsichni.map((u) => [u.id, u]))
  const mimo = vsichni.filter((u) => !hodnocene.has(u.id))

  const losovat = protokolAt !== null && jePotrebaLosovat(v, kapacita)
  const kontrola = protokolAt ? kontrolaVztahu(podklady, kapacita) : null
  const cekaji = vsichni.filter((u) => u.stav === 'k_rozhodnuti' || u.stav === 'dotaznik_odeslan')
  const prijato = cekaji.filter((u) => u.navrh === 'prijat').length
  const bezNavrhu = cekaji.filter((u) => u.navrh === null).length

  // Přijaté dítě s horším pořadím než dítě odmítnuté kvůli kapacitě: ředitel to musí umět zdůvodnit.
  const poradiPodle = (navrh: string) => v.filter((r) => radek.get(r.uchazec.id)?.navrh === navrh && r.poradi).map((r) => r.poradi!)
  const mimoPoradi = Math.max(0, ...poradiPodle('prijat')) > Math.min(Infinity, ...poradiPodle('nepryjat_kapacita'))

  const dnes = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(new Date())
  const brani = [
    !protokolAt && 'Protokol komise ještě není uzavřený.',
    losovat && 'O přijetí rozhoduje shoda bodů, nejdřív losujte.',
    bezNavrhu > 0 && `Bez návrhu rozhodnutí: ${bezNavrhu}.`,
    prijato > kapacita && `Navrženo přijmout ${prijato} dětí, míst je ${kapacita}.`,
    (!terminNahlizeni || !terminSeznamu) && 'Na stránce Postup zápisu chybí termín nahlížení do spisu nebo seznamu.',
    terminNahlizeni && dnes <= terminNahlizeni && `Nahlížení do spisu je ${datumCz(terminNahlizeni)}, rozhodnout jde až další den.`,
    terminSeznamu && dnes < terminSeznamu && `Seznam se zveřejňuje ${datumCz(terminSeznamu)}.`,
    cekaji.length === 0 && 'Žádná žádost nečeká na rozhodnutí.',
  ].filter((x): x is string => typeof x === 'string')

  const vysledekBunka = (id: string) => {
    const u = radek.get(id)!
    return cekaji.includes(u) && !zverejnenoAt
      ? <Navrh id={u.id} jmeno={u.jmeno} navrh={u.navrh} />
      : STAV_LABELS[u.stav]
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Hlavicka nadpis="Výsledky zápisu" popis={zverejnenoAt ? 'Zveřejněno, rodiče výsledek vidí' : 'Neveřejné návrhy, rodiče je nevidí'} />

      {zverejnenoAt && (
        <Karta nadpis="Seznam na vývěsku a web">
          <p className="text-sm text-gray-600">
            Vyvěste ho ve škole i na webu a nechte nejméně 15 dnů. Nepřijatým doručte rozhodnutí do datové schránky
            nebo doporučeně, PDF je na detailu jejich žádosti.
          </p>
          <div className="flex flex-wrap gap-2">
            <a download href="/dashboard/zapis/vysledky/seznam" className={tlacitkoHlavni}>Seznam přijatých (PDF)</a>
            <a download href="/dashboard/zapis/vysledky/seznam?vse=1" className={tlacitko}>Výsledek u každého čísla (PDF)</a>
          </div>
        </Karta>
      )}

      <Karta nadpis="Pořadí">
        <Kapacita key={kapacita} kapacita={kapacita} zamceno={zverejnenoAt !== null} />
        {!protokolAt && (
          <p className="text-sm text-gray-600">
            Pořadí je předběžné, dokud neuzavřete protokol na stránce{' '}
            <Link href="/dashboard/zapis/komise" className="text-orange-600 hover:underline">Komise a body</Link>.
          </p>
        )}
        {kontrola && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <p>
              Dětí je víc než míst a vztah k některému uchazeči {kontrola.clenove.length === 1 ? 'má' : 'mají'}: {kontrola.clenove.join(', ')}.{' '}
              {!kontrola.lzeSrovnat
                ? 'Bez nich by zbylo málo členů, takže vliv jejich bodů nejde ověřit.'
                : kontrola.zmeny.length === 0
                  ? 'I bez jejich bodů by byly přijaté stejné děti.'
                  : `Bez jejich bodů by se přijetí změnilo u čísel ${kontrola.zmeny.join(', ')}.`}
            </p>
            {kontrola.zmeny.length > 0 && (
              <p className="mt-1">Vyřadit jejich body úplně jde na stránce Komise a body vypnutím volby „Body se počítají“.</p>
            )}
          </div>
        )}
        {losovat && (
          <div className="space-y-2">
            <p className="text-sm text-gray-700">O přijetí rozhoduje shoda bodů. Los dostanou všechny děti, použije se jen při shodě.</p>
            <Losovani />
          </div>
        )}
        {rizeni.losovanoAt && <p className="text-sm text-gray-500">Losováno, u losu: {rizeni.losPritomni}.</p>}
        {protokolAt && !zverejnenoAt && !losovat && cekaji.length > 0 && <NavrhnoutVse prepise={cekaji.some((u) => u.navrh !== null)} />}
        {mimoPoradi && !zverejnenoAt && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Navrhujete přijmout dítě s nižším pořadím a jiné s vyšším pořadím kvůli kapacitě odmítnout.
          </p>
        )}
        {v.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Pořadí</th><th className="pr-3 font-medium">Číslo</th><th className="pr-3 font-medium">Dítě</th>
                  <th className="pr-3 text-right font-medium">Předpoklady</th><th className="pr-3 text-right font-medium">Vzdálenost</th>
                  <th className="pr-3 text-right font-medium">Celkem</th><th className="pr-3 font-medium">Při shodě</th>
                  <th className="font-medium">{zverejnenoAt ? 'Výsledek' : 'Návrh'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {v.map((r) => (
                  <tr key={r.uchazec.id} className={r.poradi === kapacita && v.length > kapacita ? 'border-b-2 border-b-gray-400' : ''}>
                    <td className="py-1.5 pr-3 tabular-nums">{r.poradi ? `${r.poradi}.` : '—'}</td>
                    <td className="pr-3 tabular-nums">{r.uchazec.cislo}</td>
                    <td className="pr-3"><Link href={`/dashboard/zapis/${r.uchazec.id}`} className="text-gray-900 hover:underline">{r.uchazec.jmeno}</Link></td>
                    <td className="pr-3 text-right tabular-nums">{bodyCz(r.predpoklady)}</td>
                    <td className="pr-3 text-right tabular-nums">{r.uchazec.vzdalenost ?? '—'}</td>
                    <td className="pr-3 text-right font-semibold tabular-nums">{bodyCz(r.celkem)}</td>
                    <td className="pr-3 text-gray-500">
                      {[r.uchazec.sourozenec && 'sourozenec', r.uchazec.los && `los ${r.uchazec.los}`, r.cekaNaLos && 'shoda'].filter(Boolean).join(', ')}
                    </td>
                    <td>{vysledekBunka(r.uchazec.id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {v.length > kapacita && <p className="text-xs text-gray-500">Silnější čára odděluje poslední volné místo.</p>}
      </Karta>

      {mimo.length > 0 && (
        <Karta nadpis="Mimo pořadí">
          <ul className="divide-y divide-gray-100 text-sm">
            {mimo.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><span className="tabular-nums">{u.cislo}</span> {u.jmeno}</span>
                {vysledekBunka(u.id)}
              </li>
            ))}
          </ul>
        </Karta>
      )}

      {!zverejnenoAt && (
        <Karta nadpis="Zveřejnění">
          <Zverejnit brani={brani} prijato={prijato} celkem={cekaji.length} />
        </Karta>
      )}
    </div>
  )
}

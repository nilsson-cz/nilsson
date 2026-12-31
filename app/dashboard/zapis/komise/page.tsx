// app/dashboard/zapis/komise/page.tsx
// Komise, vztahy členů k dětem, načtení bodů, ostatní kritéria a protokol.

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni } from '@/lib/enrollment/komise-queries'
import { bodyCz, chybiKProtokolu, OBLASTI, vysledky } from '@/lib/enrollment/komise'
import { Hlavicka, JenReditel, Karta, tlacitko } from '../_components/prvky'
import Clenove from './_components/Clenove'
import Kriteria from './_components/Kriteria'
import NacistBody from './_components/NacistBody'
import Protokol from './_components/Protokol'
import Vztahy from './_components/Vztahy'

export const metadata = { title: 'Komise — IS Nilsson' }
export const dynamic = 'force-dynamic'

export default async function KomisePage() {
  const supabase = await createSupabaseServerClient()
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return <JenReditel />

  const rok = aktualniRokZapisu()
  const { rizeni, vsichni, podklady } = await nactiHodnoceni(rok)
  const { clenove, vztahy, body, uchazeci } = podklady
  const zamceno = rizeni.protokolAt !== null
  const mimo = vsichni.length - uchazeci.length
  const souhrn = vysledky(podklady).filter((v) => v.prumery !== null)
    .sort((a, b) => a.uchazec.jmeno.localeCompare(b.uchazec.jmeno, 'cs'))

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Hlavicka
        nadpis="Komise a body"
        popis={`Zápis ${rok}/${rok + 1}, hodnocených dětí: ${uchazeci.length}${mimo ? `, mimo pořadí: ${mimo}` : ''}`}
      />

      <Karta nadpis="1. Členové komise">
        <Clenove
          zamceno={zamceno}
          clenove={clenove.map((c) => ({ ...c, bodu: body.filter((b) => b.clenId === c.id).length }))}
        />
      </Karta>

      <Karta nadpis="2. Vztahy k dětem">
        <p className="text-sm text-gray-500">
          Člen příbuzný nebo jinak blízký dítěti ho nehodnotí. Průměr se počítá z ostatních, aspoň ze dvou.
        </p>
        <Vztahy
          zamceno={zamceno} clenove={clenove} vztahy={vztahy}
          deti={vsichni.map((u) => ({ id: u.id, jmeno: `${u.jmeno} (${u.cislo})` }))}
        />
      </Karta>

      <Karta nadpis="3. Body z tabulek">
        {!zamceno && (
          <>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-600">
              <li>Stáhněte předlohu a otevřete ji v Google Tabulkách. Pro každého člena udělejte kopii listu.</li>
              <li>U dítěte, ke kterému má člen vztah, nechte body prázdné.</li>
              <li>Vyplněný list zkopírujte celý a vložte sem. Nové načtení nahradí předchozí body člena.</li>
            </ol>
            <a download href="/dashboard/zapis/komise/sablona" className={`${tlacitko} inline-block`}>Stáhnout předlohu (CSV)</a>
            {clenove.length > 0 && <NacistBody clenove={clenove} />}
          </>
        )}
        {souhrn.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="pb-2 text-left text-xs text-gray-500">Průměry započtených členů</caption>
              <thead className="text-left text-xs text-gray-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Číslo</th><th className="pr-3 font-medium">Dítě</th>
                  {OBLASTI.map((o) => <th key={o.klic} className="pr-3 text-right font-medium">{o.zkratka}</th>)}
                  <th className="pr-3 text-right font-medium">Součet</th><th className="text-right font-medium">Členů</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 tabular-nums">
                {souhrn.map((v) => (
                  <tr key={v.uchazec.id}>
                    <td className="py-1.5 pr-3">{v.uchazec.cislo}</td>
                    <td className="pr-3 text-gray-900">{v.uchazec.jmeno}</td>
                    {OBLASTI.map((o) => <td key={o.klic} className="pr-3 text-right">{bodyCz(v.prumery![o.klic])}</td>)}
                    <td className="pr-3 text-right font-semibold">{bodyCz(v.predpoklady)}</td>
                    <td className="text-right">{v.hodnotitelu}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Karta>

      <Karta nadpis="4. Vzdálenost a sourozenec">
        <Kriteria
          zamceno={zamceno}
          deti={uchazeci.map((u) => ({
            id: u.id, cislo: u.cislo, jmeno: u.jmeno, vzdalenost: u.vzdalenost, sourozenec: u.sourozenec, rodicVeSkole: u.rodicVeSkole,
          }))}
        />
      </Karta>

      <Karta nadpis="5. Protokol">
        <Protokol
          uzavren={rizeni.protokolAt
            ? new Date(rizeni.protokolAt).toLocaleString('cs-CZ', { timeZone: 'Europe/Prague', dateStyle: 'medium', timeStyle: 'short' })
            : null}
          zverejneno={rizeni.zverejnenoAt !== null}
          prihlaskyUzavrene={rizeni.uzavrenoAt !== null}
          chybi={chybiKProtokolu(podklady)}
        />
      </Karta>
    </div>
  )
}

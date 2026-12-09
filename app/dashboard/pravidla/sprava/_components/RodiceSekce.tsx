/**
 * R-2: sekce Rodiče na detailu verze dokumentu pro rodiče (TRD rodiče §4.2):
 * počty, tabulka po třídách (třída → dítě → zákonní zástupci se stavem),
 * potvrzení mimo okruh / ručně zapsaná a papírové potvrzení.
 */

import { createSupabaseAdmin } from '@/lib/supabase-server'
import { prehledRodicu, type Rodic, type RodicPrehled } from '@/lib/pravidla/rodice'
import { datumCz } from '@/lib/pravidla/vstup'
import { PapiroveRodiceForm, type RodicVolba } from './PapiroveRodiceForm'

const karta = 'rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900'
const BEZ_TRIDY = 'bez třídy'
const den = (iso: string) => new Date(iso).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' })

function StavRodice({ r }: { r: RodicPrehled }) {
  if (r.stav === 'potvrzeno')
    return <span className="text-teal-700 dark:text-teal-400">✓ {r.potvrzeno_at ? den(r.potvrzeno_at) : ''}</span>
  return (
    <span className={r.stav === 'po_lhute' ? 'text-red-600' : 'text-gray-500'}>
      {r.stav === 'po_lhute' ? `po lhůtě (do ${datumCz(r.lhuta_do)})` : `čeká do ${datumCz(r.lhuta_do)}`}
      {!r.ma_portal && <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-800">bez portálu</span>}
    </span>
  )
}

export async function RodiceSekce({
  supabase,
  dokumentId,
  verzeId,
  major,
  verzeRady,
  dnes,
}: {
  supabase: Rodic['supabase']
  dokumentId: string
  verzeId: string
  major: number
  verzeRady: string[]
  dnes: string
}) {
  const admin = createSupabaseAdmin()
  let vsichni: RodicPrehled[]
  try {
    vsichni = await prehledRodicu(supabase, admin, dokumentId)
  } catch (e) {
    return (
      <section className={karta}>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Rodiče</h2>
        <p className="text-sm text-red-700">Stav rodičů se nepodařilo načíst: {e instanceof Error ? e.message : 'chyba'}</p>
      </section>
    )
  }
  const rodice = vsichni.filter((r) => r.major === major)
  const jeAktualniRada = rodice.length > 0 || vsichni.length === 0

  const { data: potvrzeni } = await supabase
    .from('pravidla_potvrzeni_zz')
    .select('id, guardian_id, jmeno_rucne, deti, potvrzeno_at, zpusob')
    .in('verze_id', verzeRady)
    .order('potvrzeno_at')
  const vOkruhu = new Set(rodice.map((r) => r.guardian_id))
  const mimo = (potvrzeni ?? []).filter((p) => !p.guardian_id || !vOkruhu.has(p.guardian_id))
  const mimoIds = mimo.map((p) => p.guardian_id).filter((x): x is string => !!x)
  const { data: mimoLide } = mimoIds.length
    ? await supabase.from('guardians').select('id, first_name, last_name').in('id', mimoIds)
    : { data: [] }
  const mimoJmeno = new Map((mimoLide ?? []).map((g) => [g.id, `${g.last_name} ${g.first_name}`]))

  const potvrdilo = rodice.filter((r) => r.stav === 'potvrzeno').length
  const ceka = rodice.filter((r) => r.stav === 'ceka').length
  const poLhute = rodice.filter((r) => r.stav === 'po_lhute').length
  const bezPortalu = rodice.filter((r) => r.stav !== 'potvrzeno' && !r.ma_portal).length

  // třída → dítě → zákonní zástupci
  const tridy = new Map<string, Map<string, RodicPrehled[]>>()
  for (const r of rodice)
    for (const d of r.deti) {
      const t = d.trida || BEZ_TRIDY
      if (!tridy.has(t)) tridy.set(t, new Map())
      const deti = tridy.get(t)!
      deti.set(d.jmeno, [...(deti.get(d.jmeno) ?? []), r])
    }
  const nazvyTrid = [...tridy.keys()].sort((a, b) => (a === BEZ_TRIDY ? 1 : b === BEZ_TRIDY ? -1 : a.localeCompare(b, 'cs', { numeric: true })))

  const volby: RodicVolba[] = rodice.map((r) => ({
    id: r.guardian_id,
    jmeno: r.jmeno,
    deti: r.deti.map((d) => `${d.jmeno}${d.trida ? ` (${d.trida})` : ''}`).join(', '),
    tridy: r.deti.map((d) => d.trida || BEZ_TRIDY),
    potvrdil: r.stav === 'potvrzeno',
  }))

  return (
    <section className={`${karta} space-y-3`}>
      <h2 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Rodiče</h2>
      {!jeAktualniRada ? (
        <p className="text-sm text-gray-500">Rodiče teď potvrzují novější hlavní verzi tohoto dokumentu.</p>
      ) : rodice.length === 0 ? (
        <p className="text-sm text-gray-500">Žádní zákonní zástupci docházejících dětí.</p>
      ) : (
        <>
          <p className="text-sm text-gray-700 dark:text-stone-300">
            Potvrdilo <strong>{potvrdilo}</strong> z {rodice.length} · čeká {ceka} ·{' '}
            <span className={poLhute ? 'text-red-600' : ''}>po lhůtě {poLhute}</span>
            {bezPortalu > 0 && ` · z nepotvrzených bez portálu ${bezPortalu}`}
          </p>
          <p className="text-xs text-gray-500">
            Lhůta pro rodiče je 30 dní od vydání verze (u nově přijatých od začátku vazby k dítěti). Rodiče se o dokumentu dozvědí jen
            v portálu — e-maily se neposílají. Rodiče bez portálu řešte papírově.
          </p>
          <div className="space-y-1">
            {nazvyTrid.map((t) => {
              const deti = tridy.get(t)!
              const zz = [...new Set([...deti.values()].flat())]
              const ok = zz.filter((r) => r.stav === 'potvrzeno').length
              return (
                <details key={t} className="rounded-lg border border-gray-100 dark:border-stone-800">
                  <summary className="cursor-pointer px-3 py-1.5 text-sm">
                    <strong>{t}</strong>{' '}
                    <span className={ok === zz.length ? 'text-teal-700 dark:text-teal-400' : 'text-gray-500'}>
                      — potvrdilo {ok} z {zz.length}
                    </span>
                  </summary>
                  <table className="mb-2 w-full text-sm">
                    <tbody>
                      {[...deti.entries()]
                        .sort(([a], [b]) => a.localeCompare(b, 'cs'))
                        .map(([dite, zastupci]) =>
                          zastupci.map((r, i) => (
                            <tr key={`${dite}-${r.guardian_id}`} className="border-t border-gray-100 dark:border-stone-800">
                              <td className="w-1/3 px-3 py-1 align-top text-gray-500">{i === 0 ? dite : ''}</td>
                              <td className="px-3 py-1">{r.jmeno}</td>
                              <td className="px-3 py-1 text-right">
                                <StavRodice r={r} />
                              </td>
                            </tr>
                          )),
                        )}
                    </tbody>
                  </table>
                </details>
              )
            })}
          </div>
        </>
      )}

      {mimo.length > 0 && (
        <div className="border-t border-gray-100 pt-2 dark:border-stone-800">
          <h3 className="mb-1 text-xs font-semibold uppercase text-gray-500">Další potvrzení této verze ({mimo.length})</h3>
          <ul className="text-sm">
            {mimo.map((p) => (
              <li key={p.id} className="flex justify-between gap-2 py-0.5">
                <span>
                  {p.guardian_id ? (mimoJmeno.get(p.guardian_id) ?? '—') : p.jmeno_rucne}
                  <span className="text-xs text-gray-500"> · {p.guardian_id ? 'dítě již školu nenavštěvuje' : 'osoba mimo Nilsson'}</span>
                </span>
                <span className="text-gray-500">
                  {den(p.potvrzeno_at)} · {p.zpusob === 'papirove' ? 'papírově' : 'v portálu'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {jeAktualniRada && (
        <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-stone-800">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-stone-300">Zapsat papírové potvrzení rodičů</h3>
          <p className="text-xs text-gray-500">Podle podepsané listiny (např. z třídních schůzek). Zápis verzi zamkne.</p>
          <PapiroveRodiceForm verzeId={verzeId} rodice={volby} tridy={nazvyTrid} dnes={dnes} />
        </div>
      )}
    </section>
  )
}

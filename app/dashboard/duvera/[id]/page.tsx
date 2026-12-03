import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { detailPodnetu, kandidatiEskalace, zapsatOtevreni, ROLE_CTENARE_LABEL, TYP_LABEL } from '@/lib/duvera/ctenar-data'
import { Eskalace, OvladaniPodnetu, PsaniOdpovedi, Vyrazeni } from './OvladaniPodnetu'

// Detail podnětu pro čtenáře (TRD §7.2). Neexistující podnět i podnět bez
// přístupu → 404 (stejná odpověď, nic neprozradí).

export const metadata = { title: 'Podnět | Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

const AKCE: Record<string, string> = {
  otevrel: 'otevřel(a)', odpovedel: 'odpověděl(a)', poznamka: 'interní poznámka', eskaloval: 'přizval(a) dalšího',
  zmenil_stav: 'změnil(a) stav', zmenil_tema: 'změnil(a) téma', zapsal_papir: 'zapsal(a) papírový podnět',
  vyradil: 'vyřadil(a) jako nevhodné',
}

function cas(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export default async function PodnetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const ja = await requireDuveraOvereni(`/dashboard/duvera/${id}`)
  const d = await detailPodnetu(id)
  if (!d) notFound()
  const [kandidati] = await Promise.all([kandidatiEskalace(id), zapsatOtevreni(id, ja.staffId)])

  const { podnet: p } = d
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <Link href="/dashboard/duvera" className="text-sm text-gray-500 hover:underline">← Schránka důvěry</Link>

      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-stone-100">
          Podnět z {cas(p.prijato)}
        </h1>
        <p className="text-sm text-gray-500 dark:text-stone-400">
          {p.zdroj === 'papir' ? 'Papírová schránka' : 'Web'} · pisatel: {TYP_LABEL[p.typ] ?? p.typ}
          {p.trida ? ` · třída ${p.trida}` : ''}
        </p>
      </div>

      <OvladaniPodnetu id={p.id} stav={p.stav} tema={p.tema} vyrazeno={p.vyrazeno} />

      <section className="space-y-1 rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-stone-700 dark:bg-stone-900">
        <p>
          <span className="text-gray-500">Čtenáři:</span>{' '}
          {d.ctenari.map((c) => `${c.jmeno} (${ROLE_CTENARE_LABEL[c.role] ?? c.role})`).join(', ')}
        </p>
        {d.vylouceni.length > 0 && (
          <p className="text-red-700 dark:text-red-400">
            <span className="text-gray-500">Pisatel si nepřeje, aby zprávu četl(a):</span> {d.vylouceni.join(', ')}.
            Tuto osobu nezapojujte ani o podnětu neinformujte.
          </p>
        )}
        {p.stav !== 'uzavreno' && (
          <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
            <Eskalace id={p.id} kandidati={kandidati} />
            <Vyrazeni id={p.id} papir={p.zdroj === 'papir'} />
          </div>
        )}
        {p.pisatelNavrhUzavrit && p.stav !== 'uzavreno' && (
          <p className="text-sky-700 dark:text-sky-400">Pisatel dal vědět, že je to podle něj vyřešené.</p>
        )}
      </section>

      <ol className="space-y-3">
        {d.zpravy.map((z) => (
          <li
            key={z.id}
            className={
              z.autor === 'system'
                ? 'rounded-lg bg-sky-50 px-4 py-2 text-sm text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                : z.interni
                  ? 'rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/40'
                  : `rounded-xl border px-4 py-3 ${z.autor === 'pisatel' ? 'mr-8 border-gray-200 bg-white dark:border-stone-700 dark:bg-stone-900' : 'ml-8 border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'}`
            }
          >
            <p className="mb-1 text-xs text-gray-500">
              {z.autor === 'pisatel' ? 'Pisatel' : z.autor === 'system' ? 'Systém' : (z.jmeno ?? 'Škola')}
              {z.interni ? ' · interní poznámka (pisatel nevidí)' : ''} · {cas(z.kdy)}
            </p>
            <p className="whitespace-pre-wrap text-gray-900 dark:text-stone-100">{z.text}</p>
          </li>
        ))}
      </ol>

      <PsaniOdpovedi id={p.id} papir={p.zdroj === 'papir'} prvniOdpoved={!d.zpravy.some((z) => z.autor === 'skola' && !z.interni)} />

      <details className="rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-stone-700 dark:bg-stone-900">
        <summary className="cursor-pointer text-gray-600 dark:text-stone-300">Kdo podnět otevřel a co udělal</summary>
        <ul className="mt-2 space-y-1 text-gray-600 dark:text-stone-400">
          {d.audit.map((a, i) => (
            <li key={i}>{cas(a.kdy)} · {a.jmeno} · {AKCE[a.akce] ?? a.akce}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}

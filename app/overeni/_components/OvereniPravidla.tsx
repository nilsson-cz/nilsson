// app/overeni/_components/OvereniPravidla.tsx
// Výsledek ověření verze dokumentu Pravidla a postupy (PRD D8–D9): stručně stav,
// u zveřejněného dokumentu odkaz na aktuální PDF pro kohokoli, u interního
// odkaz pro přihlášené zaměstnance.

import type { OvereniPravidla as Data } from '@/lib/pravidla/overeni'
import { formatVerze } from '@/lib/pravidla/cislovani'
import { datumCz } from '@/lib/pravidla/vstup'
import { OvereniShell } from './OvereniShell'

const ZELENA = 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
const ZLUTA = 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'
const CERVENA = 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200'

function Radek({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100 dark:border-stone-800 last:border-b-0">
      <dt className="text-sm text-stone-500 dark:text-stone-400">{label}</dt>
      <dd className="text-sm text-right text-stone-900 dark:text-stone-100">{value}</dd>
    </div>
  )
}

export function OvereniPravidla({ z }: { z: Data }) {
  const s = z.stav
  let cls = ZELENA
  let label = ''
  let text = ''
  switch (s.stav) {
    case 'aktualni':
      label = '✓ Aktuální verze'
      text = s.nastupce
        ? `Tato verze platí. Od ${datumCz(s.nastupce.platnost_od)} ji nahradí verze ${formatVerze(s.nastupce)}.`
        : 'Držíte platnou verzi dokumentu.'
      break
    case 'budouci':
      cls = ZLUTA
      label = 'Verze zatím neplatí'
      text = `Tato verze nabude účinnosti ${datumCz(s.platnost_od)}. Do té doby platí předchozí verze.`
      break
    case 'nahrazena':
      cls = CERVENA
      label = '✗ Zastaralá verze'
      text = s.ucinna
        ? `Platí verze ${formatVerze(s.ucinna)} od ${datumCz(s.ucinna.platnost_od)}${s.drobna ? ' (drobná oprava)' : ''}. Tento výtisk nepoužívejte.`
        : 'Tato verze byla nahrazena. Tento výtisk nepoužívejte.'
      break
    case 'zruseno':
      cls = CERVENA
      label = '✗ Dokument byl zrušen'
      text = `Zrušeno k ${datumCz(s.zruseno_k)}. Tento výtisk nepoužívejte.`
      break
  }

  return (
    <OvereniShell titulek="Ověření aktuálnosti dokumentu">
      <div className={`rounded-xl border p-5 space-y-1 ${cls}`}>
        <p className="font-medium">{label}</p>
        <p className="text-sm opacity-90">{text}</p>
      </div>

      <dl className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-5 py-3">
        <Radek label="Dokument" value={z.dokument} />
        <Radek label="Ověřovaná verze" value={z.verze} />
        <Radek label="Platnost od" value={datumCz(z.platnost_od)} />
        <Radek label="Ověřovací kód" value={z.kod} />
      </dl>

      {z.aktualniKod && (
        <a
          href={`/overeni/${z.aktualniKod}/pdf`}
          className="block rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-5 py-3 text-center text-sm font-medium text-teal-700 dark:text-teal-400 hover:bg-stone-50 dark:hover:bg-stone-800"
        >
          Stáhnout aktuální verzi (PDF){z.aktualniVerejna ? '' : ' — pro zaměstnance školy'}
        </a>
      )}
    </OvereniShell>
  )
}

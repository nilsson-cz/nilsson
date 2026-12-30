import type { Uplnost, UplnostStav } from '@/lib/enrollment/uplnost'

// Symbol stavu v přehledu žádostí. Význam nese znak, barva ho jen podporuje;
// podrobnost je v bublině (title) a pro čtečky v textu.

const SYMBOL: Record<UplnostStav, { znak: string; trida: string; legenda: string }> = {
  ok:     { znak: '✓', trida: 'bg-green-100 text-green-800', legenda: 'v pořádku' },
  pozor:  { znak: '!', trida: 'bg-amber-100 text-amber-800', legenda: 'ověřit nebo čeká se' },
  info:   { znak: 'i', trida: 'bg-blue-100 text-blue-800', legenda: 'nelze pozvat, důvod uveden' },
  chybi:  { znak: '✕', trida: 'bg-red-100 text-red-800', legenda: 'chybí' },
  netyka: { znak: '–', trida: 'text-gray-400', legenda: 'netýká se' },
}

function Znak({ stav }: { stav: UplnostStav }) {
  const s = SYMBOL[stav]
  return (
    <span aria-hidden className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${s.trida}`}>
      {s.znak}
    </span>
  )
}

export function UplnostSymbol({ nazev, uplnost }: { nazev: string; uplnost: Uplnost }) {
  return (
    <span title={`${nazev}: ${uplnost.popis}`} className="inline-flex cursor-help">
      <Znak stav={uplnost.stav} />
      <span className="sr-only">{uplnost.popis}</span>
    </span>
  )
}

export function UplnostLegenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
      {(Object.keys(SYMBOL) as UplnostStav[]).map((stav) => (
        <span key={stav} className="inline-flex items-center gap-1.5">
          <Znak stav={stav} /> {SYMBOL[stav].legenda}
        </span>
      ))}
      <span>Podrobnost se ukáže po najetí myší.</span>
    </div>
  )
}

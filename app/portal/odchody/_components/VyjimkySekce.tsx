'use client'

/**
 * Jednorázové změny odchodu jednoho dítěte (migrace 193) — „Změnit pro dnešek".
 * Seznam aktivních změn od dneška se stavem převzetí školou, zrušení do času odchodu.
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { zrusitVyjimku } from '@/app/actions/odchody'
import VyjimkaFormular from '@/components/odchody/VyjimkaFormular'
import {
  DNY,
  isoDenVTydnu,
  popisVyjimky,
  type OdchodDite,
  type OdchodNastaveniPortal,
  type OdchodVyjimka,
  type PoverenaOsoba,
} from '@/lib/odchody'

function popisDne(datum: string, dnes: string): string {
  if (datum === dnes) return 'Dnes'
  const nazev = DNY.find((d) => d.den === isoDenVTydnu(datum))?.nazev ?? ''
  const [, m, d] = datum.split('-').map((n) => parseInt(n, 10))
  return `${nazev.charAt(0).toUpperCase()}${nazev.slice(1)} ${d}. ${m}.`
}

function casZIso(iso: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(iso))
}

function Stav({ v }: { v: OdchodVyjimka }) {
  if (v.prevzato_at) {
    return (
      <span className="text-xs text-(--portal-success)">
        ✓ Škola převzala{v.prevzal ? ` (${v.prevzal})` : ''} v {casZIso(v.prevzato_at)}
      </span>
    )
  }
  if (v.eskalovano_at) {
    return (
      <span className="text-xs text-(--portal-warn)">
        Zatím nepotvrzeno školou — pro jistotu prosím zavolejte.
      </span>
    )
  }
  return <span className="text-xs text-(--portal-text-subtle)">Čeká na potvrzení školou…</span>
}

export default function VyjimkySekce({
  dite,
  osoby,
  nastaveni,
}: {
  dite: OdchodDite
  osoby: PoverenaOsoba[]
  nastaveni: OdchodNastaveniPortal
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [otevreno, setOtevreno] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dnes = nastaveni.dnes
  const dnesDen = isoDenVTydnu(dnes)
  const pravidloDnes = dnesDen <= 5 ? dite.povereni?.pravidla.find((p) => p.den === dnesDen) : undefined
  const osobaJmeno = (id: string | null) => (id ? osoby.find((o) => o.id === id)?.jmeno ?? null : null)

  // Zrušit lze jen do času odchodu (DB to hlídá taky).
  const lzeZrusit = (v: OdchodVyjimka) => v.datum > dnes || v.cas > nastaveni.ted

  function zrusit(id: string) {
    if (!confirm('Zrušit tuto změnu? Platit bude zase obvyklé nastavení odchodu.')) return
    setError(null)
    startTransition(async () => {
      const res = await zrusitVyjimku(id)
      if (!res.success) return setError(res.error)
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      {dite.vyjimky.length > 0 && (
        <ul className="space-y-2">
          {dite.vyjimky.map((v) => (
            <li key={v.id} className="rounded-lg border border-(--portal-accent)/30 bg-(--portal-accent)/5 px-3 py-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-(--portal-text)">
                    <span className="font-medium">{popisDne(v.datum, dnes)}:</span>{' '}
                    {popisVyjimky(v, osobaJmeno(v.osoba_id))}
                  </p>
                  {v.druzina_odhlaseno && (
                    <p className="text-xs text-(--portal-text-subtle)">Na tento den odhlášeno z družiny.</p>
                  )}
                  <Stav v={v} />
                </div>
                {lzeZrusit(v) && (
                  <button
                    onClick={() => zrusit(v.id)}
                    disabled={isPending}
                    className="text-xs text-(--portal-text-muted) hover:text-red-600 shrink-0 disabled:opacity-50"
                  >
                    Zrušit
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
      )}

      {otevreno ? (
        <VyjimkaFormular
          studentId={dite.student_id}
          krestni={dite.first_name}
          osoby={osoby.map((o) => ({ id: o.id, jmeno: o.jmeno }))}
          dnes={dnes}
          vychoziCas={pravidloDnes?.cas ?? '15:30'}
          theme="portal"
          onHotovo={() => { setOtevreno(false); router.refresh() }}
          onZrusit={() => setOtevreno(false)}
        />
      ) : (
        <button
          onClick={() => { setError(null); setOtevreno(true) }}
          className="w-full text-sm py-2 rounded-lg border border-dashed border-(--portal-border-md) text-(--portal-accent) hover:bg-(--portal-surface-hover)"
        >
          Změnit odchod jen pro dnešek / jeden den
        </button>
      )}
      <p className="text-xs text-(--portal-text-subtle)">
        Změnu lze zadat i po uzávěrce družiny, nejpozději do času odchodu. Škola ji potvrdí; když ji do{' '}
        {nastaveni.eskalace_min} minut nikdo nepřevezme, dáme vám vědět.
      </p>
    </div>
  )
}

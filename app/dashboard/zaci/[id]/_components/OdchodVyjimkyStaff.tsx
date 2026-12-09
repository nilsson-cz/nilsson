'use client'

/**
 * Karta žáka — jednorázové změny odchodu (migrace 193): přehled od dneška,
 * převzetí, zrušení a zápis změny za rodiče (telefon/osobně/e-mail, D8).
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { prevzitVyjimku, zrusitVyjimku } from '@/app/actions/odchody'
import VyjimkaFormular from '@/components/odchody/VyjimkaFormular'
import { DNY, VYJIMKA_ZDROJ_LABEL, isoDenVTydnu, popisVyjimky, type VyjimkaZdroj, type VyjimkaZpusob } from '@/lib/odchody'

export type StaffVyjimka = {
  id: string
  datum: string
  cas: string
  zpusob: VyjimkaZpusob
  osoba_jmeno: string | null
  jina_jmeno: string | null
  jina_telefon: string | null
  jina_vztah: string | null
  poznamka: string | null
  zdroj: string
  prevzal: string | null
  prevzato_cas: string | null
  druzina_odhlaseno: boolean
}

function popisDne(datum: string, dnes: string): string {
  if (datum === dnes) return 'Dnes'
  const nazev = DNY.find((d) => d.den === isoDenVTydnu(datum))?.nazev ?? ''
  const [, m, d] = datum.split('-').map((n) => parseInt(n, 10))
  return `${nazev} ${d}. ${m}.`
}

export default function OdchodVyjimkyStaff({
  studentId,
  krestni,
  vyjimky,
  osoby,
  dnes,
  ted,
  vychoziCas,
}: {
  studentId: string
  krestni: string
  vyjimky: StaffVyjimka[]
  osoby: { id: string; jmeno: string }[]
  dnes: string
  ted: string
  vychoziCas: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [otevreno, setOtevreno] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function akce(fn: () => Promise<{ success: true } | { success: false; error: string }>) {
    setError(null)
    startTransition(async () => {
      const res = await fn()
      if (!res.success) setError(res.error)
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-gray-500">Jednorázové změny</p>
      {vyjimky.length === 0 && !otevreno && <p className="text-sm text-gray-400 italic">Žádné</p>}
      {vyjimky.map((v) => (
        <div key={v.id} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-gray-800">
                <span className="font-medium">{popisDne(v.datum, dnes)}:</span> {popisVyjimky(v, v.osoba_jmeno)}
              </p>
              {v.zpusob === 'jina_osoba' && (
                <p className="text-xs text-gray-600">
                  {v.jina_vztah && <>{v.jina_vztah} · </>}
                  {v.jina_telefon && <a href={`tel:${v.jina_telefon}`} className="hover:text-gray-900">{v.jina_telefon}</a>}
                  {' · ověřit doklad totožnosti'}
                </p>
              )}
              {v.poznamka && <p className="text-xs text-gray-600">„{v.poznamka}&ldquo;</p>}
              <p className="text-xs text-gray-400">
                {VYJIMKA_ZDROJ_LABEL[v.zdroj as VyjimkaZdroj] ?? v.zdroj}
                {v.druzina_odhlaseno && ' · odhlášeno z družiny'}
                {v.prevzal ? ` · převzal(a) ${v.prevzal} ${v.prevzato_cas ?? ''}` : ''}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              {!v.prevzal && (
                <button
                  onClick={() => akce(() => prevzitVyjimku(v.id))}
                  disabled={isPending}
                  className="text-xs px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Převzít
                </button>
              )}
              {(v.datum > dnes || v.cas.slice(0, 5) > ted) && (
                <button
                  onClick={() => { if (confirm('Zrušit tuto změnu odchodu?')) akce(() => zrusitVyjimku(v.id)) }}
                  disabled={isPending}
                  className="text-xs text-gray-500 hover:text-red-600 disabled:opacity-50"
                >
                  Zrušit
                </button>
              )}
            </div>
          </div>
        </div>
      ))}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}

      {otevreno ? (
        <VyjimkaFormular
          studentId={studentId}
          krestni={krestni}
          osoby={osoby}
          dnes={dnes}
          vychoziCas={vychoziCas}
          theme="dashboard"
          onHotovo={() => { setOtevreno(false); router.refresh() }}
          onZrusit={() => setOtevreno(false)}
        />
      ) : (
        <button
          onClick={() => { setError(null); setOtevreno(true) }}
          className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
        >
          + Zapsat změnu za rodiče
        </button>
      )}
    </div>
  )
}

'use client'

// Nevratné uzavření přihlášek k zápisu (migrace 213). Dvojí potvrzení: rozbalit
// přehled a zaškrtnout, že akce nejde vrátit.

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { uzavritZapis } from '@/app/actions/enrollment-settings'

export default function UzavritPrihlasky({
  rok, odeslane, rozpracovane, predTerminem,
}: {
  rok: number
  odeslane: number
  rozpracovane: string[]
  /** termín zápisu, pokud ještě nenastal */
  predTerminem: string | null
}) {
  const router = useRouter()
  const [otevreno, setOtevreno] = useState(false)
  const [rozumim, setRozumim] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function uzavrit() {
    setError(null)
    startTransition(async () => {
      const res = await uzavritZapis(rok)
      if (!res.success) {
        setError(res.error)
        return
      }
      setOtevreno(false)
      router.refresh()
    })
  }

  if (!otevreno) {
    return (
      <button
        type="button"
        onClick={() => { setRozumim(false); setError(null); setOtevreno(true) }}
        className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors"
      >
        Uzavřít přihlášky k zápisu…
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-red-200 bg-white p-5 space-y-3 text-sm text-gray-700">
      <h2 className="text-base font-semibold text-gray-900">Uzavřít přihlášky k zápisu {rok}?</h2>
      {predTerminem && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
          Zápis je až {predTerminem}. Po uzavření už nikdo přihlášku neodešle, ani na místě.
        </p>
      )}
      <ul className="list-disc pl-5 space-y-1">
        <li>Odeslané přihlášky: <strong>{odeslane}</strong>. Zůstanou beze změny.</li>
        <li>
          Rozpracované přihlášky: <strong>{rozpracovane.length}</strong>
          {rozpracovane.length > 0 && <>. Už je nepůjde odeslat: {rozpracovane.join(', ')}</>}
        </li>
        <li>Přestupů se uzavření netýká.</li>
      </ul>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={rozumim} onChange={(e) => setRozumim(e.target.checked)} className="rounded" />
        Rozumím, že uzavření nejde vrátit.
      </label>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!rozumim || isPending}
          onClick={uzavrit}
          className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
        >
          {isPending ? 'Uzavírám…' : 'Uzavřít nevratně'}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setOtevreno(false)}
          className="rounded-lg px-4 py-2 font-medium text-gray-500 hover:bg-gray-50 transition-colors"
        >
          Zrušit
        </button>
      </div>
    </div>
  )
}

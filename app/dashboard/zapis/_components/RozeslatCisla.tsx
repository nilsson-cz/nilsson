'use client'

// Rozeslání registračních čísel žádostem, kterým e-mail ještě neodešel
// (odeslané před migrací 213, nebo když odeslání selhalo).

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { rozeslatRegistracniCisla } from '@/app/actions/enrollment-settings'

export default function RozeslatCisla({ pocet }: { pocet: number }) {
  const router = useRouter()
  const [zprava, setZprava] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function rozeslat() {
    if (!window.confirm(`Odeslat rodičům e-mail s registračním číslem? Počet žádostí: ${pocet}`)) return
    setZprava(null)
    startTransition(async () => {
      const res = await rozeslatRegistracniCisla()
      setZprava(res.success
        ? `Odesláno: ${res.data.odeslano}${res.data.selhalo ? `, nepodařilo se: ${res.data.selhalo}` : ''}`
        : res.error)
      router.refresh()
    })
  }

  if (pocet === 0 && !zprava) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm text-gray-700">
      {pocet > 0 && (
        <>
          <span>Registrační číslo ještě nedostali e-mailem rodiče u <strong>{pocet}</strong> žádostí.</span>
          <button
            type="button"
            disabled={isPending}
            onClick={rozeslat}
            className="rounded-lg border border-gray-200 px-3 py-1.5 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {isPending ? 'Odesílám…' : 'Rozeslat čísla'}
          </button>
        </>
      )}
      {zprava && <span role="status" className="text-gray-500">{zprava}</span>}
    </div>
  )
}

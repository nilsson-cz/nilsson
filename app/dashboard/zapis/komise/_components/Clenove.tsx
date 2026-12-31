'use client'

import { useState } from 'react'
import { nastavHodnoti, odebratClena, pridatClena } from '@/app/actions/enrollment-komise'
import { Chyba, pole, tlacitko } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'

export default function Clenove({ clenove, zamceno }: {
  clenove: { id: string; jmeno: string; hodnoti: boolean; bodu: number }[]
  zamceno: boolean
}) {
  const [jmeno, setJmeno] = useState('')
  const { pending, error, spustit } = useAkce()

  return (
    <div className="space-y-3">
      {clenove.length > 0 && (
        <ul className="divide-y divide-gray-100 text-sm">
          {clenove.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="font-medium text-gray-900">{c.jmeno}</span>
              <span className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-gray-600">
                  <input
                    type="checkbox" className="rounded" checked={c.hodnoti} disabled={zamceno || pending}
                    onChange={(e) => { const h = e.target.checked; spustit(() => nastavHodnoti(c.id, h)) }}
                  />
                  Body se počítají
                </label>
                {!zamceno && (
                  <button
                    type="button" className={tlacitko} disabled={pending}
                    onClick={() => {
                      if (c.bodu === 0 || confirm(`${c.jmeno}: smažou se i body u ${c.bodu} dětí. Odebrat?`)) {
                        spustit(() => odebratClena(c.id))
                      }
                    }}
                  >
                    Odebrat
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!zamceno && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); spustit(() => pridatClena(jmeno), () => setJmeno('')) }}
        >
          <input
            aria-label="Jméno člena komise" placeholder="Jméno a příjmení s tituly" value={jmeno}
            onChange={(e) => setJmeno(e.target.value)} className={`${pole} w-72 max-w-full`}
          />
          <button type="submit" className={tlacitko} disabled={pending || !jmeno.trim()}>Přidat člena</button>
        </form>
      )}
      <Chyba text={error} />
    </div>
  )
}

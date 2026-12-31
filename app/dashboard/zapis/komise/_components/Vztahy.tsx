'use client'

import { useState } from 'react'
import { odebratVztah, pridatVztah } from '@/app/actions/enrollment-komise'
import { Chyba, pole, tlacitko } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'

interface Polozka { id: string; jmeno: string }

export default function Vztahy({ clenove, deti, vztahy, zamceno }: {
  clenove: Polozka[]
  deti: Polozka[]
  vztahy: { clenId: string; uchazecId: string; duvod: string }[]
  zamceno: boolean
}) {
  const [clenId, setClenId] = useState('')
  const [diteId, setDiteId] = useState('')
  const [duvod, setDuvod] = useState('')
  const { pending, error, spustit } = useAkce()
  const jmeno = (seznam: Polozka[], id: string) => seznam.find((x) => x.id === id)?.jmeno ?? '—'

  return (
    <div className="space-y-3">
      {vztahy.length === 0 ? (
        <p className="text-sm text-gray-500">Zatím žádný vztah.</p>
      ) : (
        <ul className="divide-y divide-gray-100 text-sm">
          {vztahy.map((v) => (
            <li key={`${v.clenId}${v.uchazecId}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <strong className="font-medium text-gray-900">{jmeno(clenove, v.clenId)}</strong> nehodnotí:{' '}
                {jmeno(deti, v.uchazecId)} ({v.duvod})
              </span>
              {!zamceno && (
                <button type="button" className={tlacitko} disabled={pending} onClick={() => spustit(() => odebratVztah(v.clenId, v.uchazecId))}>
                  Odebrat
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!zamceno && clenove.length > 0 && deti.length > 0 && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            spustit(() => pridatVztah(clenId, diteId, duvod), () => { setDiteId(''); setDuvod('') })
          }}
        >
          <select aria-label="Člen komise" value={clenId} onChange={(e) => setClenId(e.target.value)} className={pole}>
            <option value="">Člen komise…</option>
            {clenove.map((c) => <option key={c.id} value={c.id}>{c.jmeno}</option>)}
          </select>
          <select aria-label="Dítě" value={diteId} onChange={(e) => setDiteId(e.target.value)} className={pole}>
            <option value="">Dítě…</option>
            {deti.map((d) => <option key={d.id} value={d.id}>{d.jmeno}</option>)}
          </select>
          <input aria-label="Vztah k dítěti" placeholder="Vztah, např. babička" value={duvod} onChange={(e) => setDuvod(e.target.value)} className={pole} />
          <button type="submit" className={tlacitko} disabled={pending || !clenId || !diteId || !duvod.trim()}>Přidat vztah</button>
        </form>
      )}
      <Chyba text={error} />
    </div>
  )
}

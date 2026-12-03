'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { overit, poslatKod } from '../actions'

const btn = 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50'

export function OvereniForm({ cil }: { cil: string }) {
  const router = useRouter()
  const [odeslano, setOdeslano] = useState<string | null>(null)
  const [kod, setKod] = useState('')
  const [chyba, setChyba] = useState<string | null>(null)
  const [pracuji, start] = useTransition()

  function poslat() {
    setChyba(null)
    start(async () => {
      const r = await poslatKod()
      if (r.ok) setOdeslano(r.email)
      else setChyba(r.chyba)
    })
  }

  function potvrdit(e: React.FormEvent) {
    e.preventDefault()
    setChyba(null)
    start(async () => {
      const r = await overit(kod)
      if (r.ok) router.replace(cil)
      else setChyba(r.chyba)
    })
  }

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
      {!odeslano ? (
        <button type="button" onClick={poslat} disabled={pracuji} className={btn}>
          {pracuji ? 'Posílám…' : 'Poslat ověřovací kód'}
        </button>
      ) : (
        <form onSubmit={potvrdit} className="space-y-3">
          <p className="text-sm text-gray-600 dark:text-stone-300">Kód jsme poslali na {odeslano}. Platí 10 minut.</p>
          <input
            value={kod}
            onChange={(e) => setKod(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123456"
            className="w-40 rounded-lg border border-gray-300 px-3 py-2 font-mono text-lg tracking-widest dark:border-stone-600 dark:bg-stone-800"
            autoFocus
          />
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pracuji || kod.replace(/\s/g, '').length !== 6} className={btn}>
              {pracuji ? 'Ověřuji…' : 'Ověřit'}
            </button>
            <button type="button" onClick={poslat} disabled={pracuji} className="text-sm text-gray-500 underline">
              Poslat nový kód
            </button>
          </div>
        </form>
      )}
      {chyba && <p className="text-sm text-red-600">{chyba}</p>}
    </div>
  )
}

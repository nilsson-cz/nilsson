'use client'

// Konverzace pisatele (PRD §5.1 Návrat). Kód je jen ve stavu komponenty:
// žádná cookie, localStorage ani URL. Po 10 min nečinnosti se konverzace zavře.

import { useCallback, useEffect, useState, useTransition } from 'react'
import { navrhnoutUzavreni, odeslatZpravu, otevritKonverzaci, type Konverzace } from '../actions'
import { Turnstile, turnstileZapnuty } from '../Turnstile'

const NECINNOST_MS = 10 * 60 * 1000
const pole = 'w-full rounded-lg border border-(--portal-border-md) bg-(--portal-surface) px-3 py-2 text-(--portal-text)'

function cas(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function KonverzacePisatele() {
  const [kod, setKod] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [tsKlic, setTsKlic] = useState(0)
  const [konv, setKonv] = useState<Konverzace | null>(null)
  const [text, setText] = useState('')
  const [chyba, setChyba] = useState<string | null>(null)
  const [aktivita, setAktivita] = useState(0)
  const [pracuji, start] = useTransition()

  const zavrit = useCallback(() => {
    setKonv(null)
    setKod('')
    setText('')
    setChyba(null)
    setToken(null)
    setTsKlic((k) => k + 1)
  }, [])

  // Automatické zavření po nečinnosti (sdílené zařízení).
  useEffect(() => {
    if (!konv) return
    const t = setTimeout(zavrit, NECINNOST_MS)
    return () => clearTimeout(t)
  }, [konv, aktivita, zavrit])

  function otevrit(e: React.FormEvent) {
    e.preventDefault()
    setChyba(null)
    start(async () => {
      const r = await otevritKonverzaci(kod, token)
      setToken(null)
      setTsKlic((k) => k + 1)
      if (r.ok) setKonv(r.konverzace)
      else setChyba(r.chyba)
    })
  }

  function poslat(e: React.FormEvent) {
    e.preventDefault()
    setChyba(null)
    setAktivita((a) => a + 1)
    start(async () => {
      const r = await odeslatZpravu(kod, text)
      if (r.ok) {
        setKonv(r.konverzace)
        setText('')
      } else setChyba(r.chyba)
    })
  }

  function navrhnout() {
    setAktivita((a) => a + 1)
    start(async () => {
      const r = await navrhnoutUzavreni(kod)
      if (r.ok) setKonv(r.konverzace)
      else setChyba(r.chyba)
    })
  }

  if (!konv) {
    return (
      <form onSubmit={otevrit} className="portal-card space-y-3 px-5 py-5" autoComplete="off">
        <label className="block space-y-1">
          <span className="font-semibold">Tvůj kód</span>
          <input
            value={kod}
            onChange={(e) => setKod(e.target.value)}
            placeholder="např. zelená-liška-482"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={`${pole} font-mono`}
          />
        </label>
        <p className="text-xs text-(--portal-text-subtle)">Na velkých písmenech, háčcích ani čárkách nezáleží.</p>
        <Turnstile key={tsKlic} onToken={setToken} />
        {chyba && <p className="rounded-lg bg-(--portal-danger-subtle) px-3 py-2 text-sm text-(--portal-danger)">{chyba}</p>}
        <button
          type="submit"
          disabled={!kod.trim() || pracuji || (turnstileZapnuty() && !token)}
          className="w-full rounded-lg bg-(--portal-accent) px-4 py-3 font-semibold text-white disabled:opacity-50"
        >
          {pracuji ? 'Ověřuji…' : 'Otevřít'}
        </button>
      </form>
    )
  }

  return (
    <div className="space-y-4" onKeyDown={() => setAktivita((a) => a + 1)}>
      <div className="flex items-center justify-between text-sm text-(--portal-text-muted)">
        <span>Zprávu čte: {konv.ctenari.join(', ') || '—'}</span>
        <button type="button" onClick={zavrit} className="underline">Zavřít</button>
      </div>

      <ol className="space-y-3">
        {konv.zpravy.map((z) => (
          <li
            key={z.id}
            className={
              z.autor === 'system'
                ? 'rounded-lg bg-(--portal-info-subtle) px-4 py-2 text-sm text-(--portal-info)'
                : `portal-card px-4 py-3 ${z.autor === 'pisatel' ? 'ml-6' : 'mr-6 border-(--portal-accent)'}`
            }
          >
            {z.autor !== 'system' && (
              <p className="mb-1 text-xs text-(--portal-text-subtle)">
                {z.autor === 'pisatel' ? 'Ty' : (z.jmeno ?? 'Škola')} · {cas(z.kdy)}
              </p>
            )}
            <p className="whitespace-pre-wrap">{z.text}</p>
          </li>
        ))}
      </ol>

      {!konv.zpravy.some((z) => z.autor === 'skola') && (
        <p className="text-sm text-(--portal-text-muted)">
          Zatím ti nikdo neodpověděl. Odpovídáme ve školní dny, obvykle do 2 dnů. Podívej se sem zase později.
        </p>
      )}
      {konv.stav === 'uzavreno' && (
        <p className="text-sm text-(--portal-text-muted)">Tahle zpráva je uzavřená. Když napíšeš, znovu se otevře.</p>
      )}

      <form onSubmit={poslat} className="portal-card space-y-2 px-4 py-4">
        <label className="block space-y-1">
          <span className="font-semibold">Napsat dál</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={5000} className={pole} />
        </label>
        {chyba && <p className="text-sm text-(--portal-danger)">{chyba}</p>}
        <button
          type="submit"
          disabled={!text.trim() || pracuji}
          className="rounded-lg bg-(--portal-accent) px-4 py-2 font-semibold text-white disabled:opacity-50"
        >
          {pracuji ? 'Odesílám…' : 'Odeslat'}
        </button>
      </form>

      {konv.stav !== 'uzavreno' &&
        (konv.navrhUzavrit ? (
          <p className="text-sm text-(--portal-text-muted)">✓ Dali jsme vědět, že je to podle tebe vyřešené.</p>
        ) : (
          <button type="button" onClick={navrhnout} disabled={pracuji} className="text-sm underline">
            Už je to vyřešené, můžete zprávu uzavřít
          </button>
        ))}
    </div>
  )
}

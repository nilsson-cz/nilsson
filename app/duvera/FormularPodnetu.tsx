'use client'

// Formulář nového podnětu (PRD §5.1, kroky 2–7). Nic se neukládá do prohlížeče:
// po odchodu ze stránky stav zmizí. Kód se ukáže jen jednou.

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { nahledCtenaru, odeslatPodnet } from './actions'
import { Turnstile, turnstileZapnuty } from './Turnstile'

interface Clovek {
  id: string
  jmeno: string
  popisek: string | null
}

const NEVIM = 'nevim'
const NEKDO_JINY = 'jiny'

// Osnova podle metodiky „Nevypusť duši" (příloha 2) — nepovinná pomoc s psaním.
const OSNOVA = 'Co se stalo:\n\n\nJak se cítím a proč mi to vadí:\n\n\nCo bych potřeboval(a), aby bylo jinak:\n'
const jenOsnova = (t: string) => t.replace(/\s+/g, '') === OSNOVA.replace(/\s+/g, '')

const pole = 'w-full rounded-lg border border-(--portal-border-md) bg-(--portal-surface) px-3 py-2 text-(--portal-text)'
const karta = 'portal-card space-y-3 px-5 py-5'

export function FormularPodnetu(props: {
  zamestnanci: Clovek[]
  uzkySeznam: string[]
  /** staff_id → podepsaná URL fotky (jen se souhlasem staff_media). */
  fotky: Record<string, string>
  tridy: string[]
  maxVyloucenych: number
}) {
  const { zamestnanci, uzkySeznam, fotky, tridy, maxVyloucenych } = props
  const podleId = useMemo(() => new Map(zamestnanci.map((z) => [z.id, z])), [zamestnanci])
  const uzky = uzkySeznam.map((id) => podleId.get(id)).filter((z): z is Clovek => Boolean(z))

  const [typ, setTyp] = useState('neuvedeno')
  const [trida, setTrida] = useState('')
  const [text, setText] = useState('')
  const [volba, setVolba] = useState<string>(NEVIM) // NEVIM | NEKDO_JINY | staff id
  const [jiny, setJiny] = useState('')
  const [vylouceni, setVylouceni] = useState<string[]>([])
  const [pridatVyloucen, setPridatVyloucen] = useState('')
  const [web, setWeb] = useState('') // skryté pole proti botům

  const [nahled, setNahled] = useState<{ jmena: string[] } | { chyba: string } | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [tsKlic, setTsKlic] = useState(0)
  const [chyba, setChyba] = useState<string | null>(null)
  const [hotovo, setHotovo] = useState<{ kod: string; ctenari: string[] } | null>(null)
  const [odesilani, startOdesilani] = useTransition()

  const vybrany = volba === NEVIM ? null : volba === NEKDO_JINY ? jiny || null : volba
  const vylouceniKey = vylouceni.join(',')

  // Náhled „Tvou zprávu uvidí…" — vždy ze serveru (stejná logika jako při odeslání).
  useEffect(() => {
    let platne = true
    nahledCtenaru(vybrany, vylouceniKey ? vylouceniKey.split(',') : []).then((r) => {
      if (platne) setNahled(r.ok ? { jmena: r.jmena } : { chyba: r.chyba })
    })
    return () => {
      platne = false
    }
  }, [vybrany, vylouceniKey])

  function odeslat(e: React.FormEvent) {
    e.preventDefault()
    setChyba(null)
    startOdesilani(async () => {
      const r = await odeslatPodnet({ typ, trida, text, vybrany, vylouceni, turnstile: token, web })
      if (r.ok) {
        setHotovo({ kod: r.kod, ctenari: r.ctenari })
        setText('')
        window.scrollTo({ top: 0 })
      } else {
        setChyba(r.chyba)
        setToken(null)
        setTsKlic((k) => k + 1) // nový token pro další pokus
      }
    })
  }

  if (hotovo) return <Potvrzeni kod={hotovo.kod} ctenari={hotovo.ctenari} />

  const kandidatiVylouceni = zamestnanci.filter((z) => z.id !== vybrany && !vylouceni.includes(z.id))
  const lzeOdeslat =
    text.trim().length > 0 && !jenOsnova(text) && !odesilani && (!turnstileZapnuty() || token) && !(nahled && 'chyba' in nahled)

  return (
    <form onSubmit={odeslat} className="space-y-4" autoComplete="off">
      {/* Skryté pole proti botům — člověk ho nevidí ani nevyplní. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Web
          <input tabIndex={-1} value={web} onChange={(e) => setWeb(e.target.value)} autoComplete="off" />
        </label>
      </div>

      <section className={karta}>
        <h2 className="font-semibold">Kdo jsi?</h2>
        <div className="flex flex-wrap gap-2">
          {[
            ['zak', 'Žák / žákyně'],
            ['rodic', 'Rodič'],
            ['neuvedeno', 'Nechci uvést'],
          ].map(([v, l]) => (
            <label
              key={v}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${typ === v ? 'border-(--portal-accent) bg-(--portal-accent-subtle)' : 'border-(--portal-border-md)'}`}
            >
              <input type="radio" name="typ" value={v} checked={typ === v} onChange={() => setTyp(v)} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
        <label className="block space-y-1 text-sm">
          <span className="text-(--portal-text-muted)">Třída (nemusíš vyplnit)</span>
          <select value={trida} onChange={(e) => setTrida(e.target.value)} className={pole}>
            <option value="">Nechci uvést</option>
            {tridy.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
      </section>

      <section className={karta}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor="duvera-text" className="font-semibold">Co se děje?</label>
          {!text.trim() && (
            <button type="button" onClick={() => setText(OSNOVA)} className="text-sm text-(--portal-accent) underline">
              Nevím, jak začít
            </button>
          )}
        </div>
        <div className="space-y-2">
          <textarea
            id="duvera-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            maxLength={5000}
            spellCheck
            placeholder="Napiš to vlastními slovy. Klidně jen pár vět."
            className={pole}
          />
          <span className="block text-right text-xs text-(--portal-text-subtle)">{text.length} / 5000</span>
        </div>
      </section>

      <section className={karta}>
        <h2 className="font-semibold">Komu se chceš svěřit?</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <Volba aktivni={volba === NEVIM} onClick={() => setVolba(NEVIM)} jmeno="Nevím / je mi to jedno" popisek="Přečte si to metodik prevence" />
          {uzky
            .filter((z) => !vylouceni.includes(z.id))
            .map((z) => (
              <Volba key={z.id} aktivni={volba === z.id} onClick={() => setVolba(z.id)} jmeno={z.jmeno} popisek={z.popisek} foto={fotky[z.id]} />
            ))}
          <Volba aktivni={volba === NEKDO_JINY} onClick={() => setVolba(NEKDO_JINY)} jmeno="Někdo jiný…" popisek="Vybereš ze všech ve škole" />
        </div>
        {volba === NEKDO_JINY && (
          <select value={jiny} onChange={(e) => setJiny(e.target.value)} className={pole} aria-label="Vyber, komu se chceš svěřit">
            <option value="">— vyber —</option>
            {zamestnanci
              .filter((z) => !vylouceni.includes(z.id))
              .map((z) => (
                <option key={z.id} value={z.id}>{z.jmeno}{z.popisek ? ` (${z.popisek})` : ''}</option>
              ))}
          </select>
        )}
      </section>

      <section className={karta}>
        <h2 className="font-semibold">Je někdo, kdo to číst nesmí?</h2>
        <p className="text-sm text-(--portal-text-muted)">
          Nemusíš vyplnit. Koho sem dáš, ten se o tvé zprávě nedozví — ani že nějaká přišla.
        </p>
        {vylouceni.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {vylouceni.map((id) => (
              <li key={id} className="flex items-center gap-2 rounded-full bg-(--portal-danger-subtle) px-3 py-1 text-sm">
                {podleId.get(id)?.jmeno ?? '?'}
                <button
                  type="button"
                  onClick={() => setVylouceni((v) => v.filter((x) => x !== id))}
                  aria-label={`Odebrat ${podleId.get(id)?.jmeno ?? ''}`}
                  className="font-semibold"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {vylouceni.length < maxVyloucenych && (
          <select
            value={pridatVyloucen}
            onChange={(e) => {
              const id = e.target.value
              if (id) {
                setVylouceni((v) => [...v, id])
                if (volba === id) setVolba(NEVIM)
                if (jiny === id) setJiny('')
              }
              setPridatVyloucen('')
            }}
            className={pole}
            aria-label="Přidat člověka, který zprávu číst nesmí"
          >
            <option value="">+ přidat člověka</option>
            {kandidatiVylouceni.map((z) => (
              <option key={z.id} value={z.id}>{z.jmeno}</option>
            ))}
          </select>
        )}
      </section>

      <section className={`${karta} border-(--portal-accent)`}>
        <h2 className="font-semibold">Tvou zprávu uvidí</h2>
        {!nahled && <p className="text-sm text-(--portal-text-subtle)">Načítám…</p>}
        {nahled && 'jmena' in nahled && (
          <p className="text-lg">{nahled.jmena.join(' a ')}</p>
        )}
        {nahled && 'chyba' in nahled && <p className="text-sm text-(--portal-danger)">{nahled.chyba}</p>}
        <p className="text-xs text-(--portal-text-subtle)">Nikdo jiný ne. Kdyby bylo potřeba přizvat dalšího dospělého, napíšeme ti to.</p>
      </section>

      <Turnstile key={tsKlic} onToken={setToken} />
      {chyba && <p className="rounded-lg bg-(--portal-danger-subtle) px-3 py-2 text-sm text-(--portal-danger)">{chyba}</p>}
      <button
        type="submit"
        disabled={!lzeOdeslat}
        className="w-full rounded-lg bg-(--portal-accent) px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        {odesilani ? 'Odesílám…' : 'Odeslat zprávu'}
      </button>
      <p className="text-center text-sm text-(--portal-text-muted)">
        Už jsi psal(a) a máš kód? <Link href="/duvera/odpoved" className="underline">Přečti si odpověď</Link>
      </p>
    </form>
  )
}

function Volba(p: { aktivni: boolean; onClick: () => void; jmeno: string; popisek: string | null; foto?: string }) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      aria-pressed={p.aktivni}
      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left ${p.aktivni ? 'border-(--portal-accent) bg-(--portal-accent-subtle)' : 'border-(--portal-border-md)'}`}
    >
      {p.foto && (
        // eslint-disable-next-line @next/next/no-img-element -- podepsaná URL ze Supabase, bez optimalizace
        <img src={p.foto} alt="" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-full object-cover" />
      )}
      <span>
        <span className="block font-medium">{p.jmeno}</span>
        {p.popisek && <span className="block text-xs text-(--portal-text-muted)">{p.popisek}</span>}
      </span>
    </button>
  )
}

function Potvrzeni({ kod, ctenari }: { kod: string; ctenari: string[] }) {
  return (
    <div className="space-y-4">
      <div className={`${karta} text-center`}>
        <p className="text-lg font-semibold">Díky, že jsi napsal(a). Zprávu jsme dostali.</p>
        <p className="text-(--portal-text-muted)">Přečte si ji {ctenari.join(' a ')}.</p>
      </div>
      <div className={`${karta} text-center`}>
        <p className="font-semibold">Tohle je tvůj kód:</p>
        <p className="select-all break-all font-mono text-2xl font-bold tracking-wide text-(--portal-accent)">{kod}</p>
        <p className="text-sm text-(--portal-text-muted)">
          Opiš si ho nebo zapamatuj. <strong>Je to jako klíč</strong> — s ním si přečteš odpověď a můžeš psát dál.
          Nikomu ho neukazuj. Když ho ztratíš, napiš novou zprávu.
        </p>
        <p className="text-sm text-(--portal-text-muted)">Odpověď hledej nejdřív za 1–2 školní dny.</p>
      </div>
      <p className="text-center">
        <Link href="/duvera/odpoved" className="underline">Přečíst odpověď s kódem</Link>
      </p>
    </div>
  )
}

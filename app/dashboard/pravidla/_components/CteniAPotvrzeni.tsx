'use client'

// Čtení dokumentu + potvrzení seznámení (PRD D15/D16). Tlačítko se odemkne
// po doscrollování na konec; když se PDF nezobrazí, záložní cesta = otevřít
// PDF v novém okně a potvrdit s příznakem bez_scrollu.
// F3: má-li hlavní verze kontrolní otázky, objeví se po dočtení kvíz a tlačítko
// se odemkne až po správných odpovědích (server je při potvrzení ověří znovu).

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { potvrdit, zkontrolujKviz } from '../actions'
import type { OtazkaVerejna } from '@/lib/pravidla/kviz'
import { PdfViewer } from './PdfViewer'

export function CteniAPotvrzeni({
  verzeId,
  pdfUrl,
  stahnoutHref,
  potvrzeno,
  potvrditLze,
  kviz = null,
  potvrditAkce,
  textTlacitka = 'Seznámil(a) jsem se s dokumentem a rozumím mu',
}: {
  verzeId: string
  pdfUrl: string
  stahnoutHref: string
  /** Text „Potvrzeno 7. 12. 2026 14:03", nebo null. */
  potvrzeno: string | null
  /** Dokument se zaměstnance týká a čeká na potvrzení. */
  potvrditLze: boolean
  /** Kontrolní otázky bez správných odpovědí + otisk sady; null = bez kvízu. */
  kviz?: { otazky: OtazkaVerejna[]; otisk: string } | null
  /** Jiná akce potvrzení (portál rodičů); výchozí = potvrzení zaměstnance. Bez kvízu. */
  potvrditAkce?: (verzeId: string, bezScrollu: boolean) => Promise<{ ok: true } | { ok: false; error: string }>
  textTlacitka?: string
}) {
  const router = useRouter()
  const [doscrolovano, setDoscrolovano] = useState(false)
  const [zalozni, setZalozni] = useState(false)
  const [otevreno, setOtevreno] = useState(false)
  const [chyba, setChyba] = useState<string | null>(null)
  const [pracuji, start] = useTransition()

  const docteno = doscrolovano || (zalozni && otevreno)
  const [odpovedi, setOdpovedi] = useState<(number | null)[]>(() => kviz?.otazky.map(() => null) ?? [])
  const [spatne, setSpatne] = useState<number[]>([])
  const [vysvetleni, setVysvetleni] = useState<(string | null)[] | null>(null)
  const [pokusu, setPokusu] = useState(0)
  const [kontroluji, startKontrola] = useTransition()
  const kvizSplnen = !kviz || vysvetleni !== null
  const odemceno = docteno && kvizSplnen
  const vseZodpovezeno = odpovedi.every((o) => o !== null)

  function zkontroluj() {
    if (!kviz) return
    setChyba(null)
    startKontrola(async () => {
      const n = pokusu + 1
      setPokusu(n)
      const r = await zkontrolujKviz(verzeId, odpovedi as number[], kviz.otisk)
      if (!r.ok) return setChyba(r.error)
      setSpatne(r.spatne)
      setVysvetleni(r.spatne.length ? null : r.vysvetleni)
    })
  }

  function zvol(i: number, j: number) {
    setOdpovedi((o) => o.map((x, k) => (k === i ? j : x)))
    setSpatne((s) => s.filter((p) => p !== i + 1))
    setVysvetleni(null)
  }

  function odeslat() {
    setChyba(null)
    start(async () => {
      const r = potvrditAkce
        ? await potvrditAkce(verzeId, !doscrolovano)
        : await potvrdit(
            verzeId,
            !doscrolovano,
            kviz ? { odpovedi: odpovedi as number[], otisk: kviz.otisk, pokusu: Math.max(1, pokusu) } : undefined,
          )
      if (r.ok) router.refresh()
      else setChyba(r.error)
    })
  }

  const panel = potvrditLze ? (
    <div className="sticky bottom-3 z-20 mt-4 rounded-xl border border-teal-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-teal-800 dark:bg-stone-900/95">
      {zalozni && (
        <p className="mb-2 text-sm text-gray-600 dark:text-stone-300">
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOtevreno(true)}
            className="font-medium text-teal-700 underline dark:text-teal-400"
          >
            Otevřít PDF v novém okně
          </a>{' '}
          a po přečtení se vraťte sem.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!odemceno || pracuji}
          onClick={odeslat}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pracuji ? 'Ukládám…' : textTlacitka}
        </button>
        {!odemceno && (
          <span className="text-xs text-gray-500">
            {!docteno
              ? zalozni
                ? 'Nejdřív otevřete PDF.'
                : 'Tlačítko se odemkne, až dočtete na konec dokumentu.'
              : 'Nejdřív správně odpovězte na kontrolní otázky.'}
          </span>
        )}
      </div>
      {chyba && <p className="mt-2 text-sm text-red-600">{chyba}</p>}
    </div>
  ) : null

  return (
    <div>
      {potvrzeno && (
        <p className="mb-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200">
          ✓ {potvrzeno}
        </p>
      )}
      <div className="mb-3 flex justify-end">
        <a href={stahnoutHref} className="text-sm text-teal-700 hover:underline dark:text-teal-400">
          Stáhnout PDF
        </a>
      </div>
      <PdfViewer url={pdfUrl} onKonec={() => setDoscrolovano(true)} onChyba={() => setZalozni(true)} />
      {potvrditLze && kviz && (
        <section className="mt-4 space-y-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-stone-200">Kontrolní otázky ({kviz.otazky.length})</h2>
          {!docteno ? (
            <p className="text-sm text-gray-500">Otázky se zobrazí, až dokument dočtete.</p>
          ) : (
            <>
              <ol className="space-y-4">
                {kviz.otazky.map((o, i) => {
                  const chybna = spatne.includes(o.poradi)
                  return (
                    <li key={o.poradi} className="space-y-1.5">
                      <p className="text-sm font-medium text-gray-900 dark:text-stone-100">
                        {o.poradi}. {o.text}
                      </p>
                      <div className="space-y-1">
                        {o.moznosti.map((m, j) => (
                          <label key={j} className="flex cursor-pointer items-start gap-2 text-sm text-gray-700 dark:text-stone-300">
                            <input
                              type="radio"
                              name={`kviz-${o.poradi}`}
                              checked={odpovedi[i] === j}
                              onChange={() => zvol(i, j)}
                              disabled={vysvetleni !== null}
                              className="mt-0.5 accent-teal-600"
                            />
                            {m}
                          </label>
                        ))}
                      </div>
                      {chybna && (
                        <p className="text-sm text-red-600 dark:text-red-400">Tahle odpověď není správná — podívejte se znovu do dokumentu.</p>
                      )}
                      {vysvetleni?.[i] && <p className="text-sm text-teal-800 dark:text-teal-300">✓ {vysvetleni[i]}</p>}
                    </li>
                  )
                })}
              </ol>
              {vysvetleni !== null ? (
                <p className="text-sm font-medium text-teal-700 dark:text-teal-400">✓ Všechny odpovědi jsou správně. Teď můžete potvrdit seznámení.</p>
              ) : (
                <button
                  type="button"
                  disabled={!vseZodpovezeno || kontroluji}
                  onClick={zkontroluj}
                  className="rounded-lg border border-teal-600 px-4 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-teal-400 dark:hover:bg-teal-950"
                >
                  {kontroluji ? 'Kontroluji…' : 'Zkontrolovat odpovědi'}
                </button>
              )}
            </>
          )}
        </section>
      )}
      {panel}
    </div>
  )
}

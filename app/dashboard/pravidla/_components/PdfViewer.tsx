'use client'

// Prohlížeč PDF s detekcí doscrollování na konec (PRD D16, TRD §8).
// pdf.js se načítá dynamicky až tady. Strany se vykreslují líně podle polohy
// (IntersectionObserver) a vzdálené se uvolňují kvůli paměti na mobilu.
// Celý soubor se stáhne najednou (bez range requestů) — signed URL má TTL 5 min.

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'

type Props = {
  url: string
  /** Zavolá se jednou, když čtenář dojede pod poslední stranu. */
  onKonec?: () => void
  /** Zavolá se, když se PDF nepodaří načíst / vykreslit (záložní cesta). */
  onChyba?: (zprava: string) => void
}

type Rozmer = { w: number; h: number }

function Strana({ doc, cislo, rozmer, sirka }: { doc: PDFDocumentProxy; cislo: number; rozmer: Rozmer; sirka: number }) {
  const obal = useRef<HTMLDivElement>(null)
  const platno = useRef<HTMLCanvasElement>(null)
  const [blizko, setBlizko] = useState(cislo <= 2)

  useEffect(() => {
    const el = obal.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setBlizko(e.isIntersecting), { rootMargin: '150% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const canvas = platno.current
    if (!canvas || !sirka) return
    if (!blizko) {
      // Uvolnit paměť vzdálené strany.
      canvas.width = 0
      canvas.height = 0
      return
    }
    let zruseno = false
    let uloha: { cancel: () => void } | null = null
    ;(async () => {
      const page = await doc.getPage(cislo)
      if (zruseno) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const viewport = page.getViewport({ scale: (sirka / rozmer.w) * dpr })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const r = page.render({ canvas, canvasContext: ctx, viewport })
      uloha = r
      await r.promise.catch(() => undefined)
    })()
    return () => {
      zruseno = true
      uloha?.cancel()
    }
  }, [doc, cislo, rozmer.w, sirka, blizko])

  return (
    <div
      ref={obal}
      data-strana={cislo}
      className="relative mx-auto bg-white shadow-sm ring-1 ring-gray-200 dark:ring-stone-700"
      style={{ width: sirka || '100%', aspectRatio: `${rozmer.w} / ${rozmer.h}` }}
    >
      <canvas ref={platno} className="block h-full w-full" aria-label={`Strana ${cislo}`} />
    </div>
  )
}

export function PdfViewer({ url, onKonec, onChyba }: Props) {
  const kontejner = useRef<HTMLDivElement>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [rozmery, setRozmery] = useState<Rozmer[]>([])
  const [sirka, setSirka] = useState(0)
  const [chyba, setChyba] = useState<string | null>(null)
  const [aktualni, setAktualni] = useState(1)
  const konecRef = useRef(onKonec)
  const chybaRef = useRef(onChyba)
  useEffect(() => {
    konecRef.current = onKonec
    chybaRef.current = onChyba
  })

  // Načtení dokumentu.
  useEffect(() => {
    let zruseno = false
    let uloha: PDFDocumentLoadingTask | null = null
    ;(async () => {
      try {
        // Legacy build: hlavní build pdf.js 6 vyžaduje nejnovější prohlížeče, tenhle
        // má doplňky i pro starší telefony. Worker musí být ze stejného buildu.
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
        if (zruseno) return
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString()
        uloha = pdfjs.getDocument({ url, disableRange: true, disableStream: true })
        const d = await uloha.promise
        const r: Rozmer[] = []
        for (let i = 1; i <= d.numPages; i++) {
          const vp = (await d.getPage(i)).getViewport({ scale: 1 })
          r.push({ w: vp.width, h: vp.height })
        }
        if (zruseno) return
        setRozmery(r)
        setDoc(d)
      } catch (e) {
        if (zruseno) return
        const zprava = e instanceof Error ? e.message : 'neznámá chyba'
        setChyba(zprava)
        chybaRef.current?.(zprava)
      }
    })()
    return () => {
      zruseno = true
      void uloha?.destroy()
    }
  }, [url])

  // Šířka stran = šířka kontejneru.
  useEffect(() => {
    const el = kontejner.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSirka(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Sentinel za poslední stranou → doscrollováno.
  useEffect(() => {
    const el = sentinel.current
    if (!el || !doc) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        konecRef.current?.()
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [doc])

  // Číslo strany pro ukazatel.
  useEffect(() => {
    const el = kontejner.current
    if (!el || !doc) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setAktualni(Number((e.target as HTMLElement).dataset.strana))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    el.querySelectorAll('[data-strana]').forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [doc, rozmery.length])

  if (chyba) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        Dokument se v prohlížeči nepodařilo zobrazit ({chyba}).
      </div>
    )
  }

  return (
    <div className="relative">
      {doc && (
        <div className="sticky top-2 z-10 mb-2 flex justify-end">
          <span className="rounded-full bg-gray-900/75 px-2.5 py-0.5 text-xs text-white">
            strana {aktualni} / {doc.numPages}
          </span>
        </div>
      )}
      <div ref={kontejner} className="space-y-3">
        {!doc && <p className="py-10 text-center text-sm text-gray-500">Načítám dokument…</p>}
        {doc && rozmery.map((r, i) => <Strana key={i} doc={doc} cislo={i + 1} rozmer={r} sirka={sirka} />)}
      </div>
      <div ref={sentinel} className="h-1" aria-hidden />
    </div>
  )
}

'use client'

import { useRef } from 'react'
import { nahratFotku, smazatFotku } from '../actions'
import { useAkce } from '../useAkce'

type Clovek = { id: string; jmeno: string }

/** Zmenší a ořízne fotku na čtverec 400×400 JPEG (bez EXIF, ~50 kB). */
async function zmensit(soubor: File): Promise<Blob> {
  const bmp = await createImageBitmap(soubor)
  const strana = Math.min(bmp.width, bmp.height)
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 400
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - strana) / 2, (bmp.height - strana) / 2, strana, strana, 0, 0, 400, 400)
  return new Promise((ok, chyba) => canvas.toBlob((b) => (b ? ok(b) : chyba(new Error('toBlob'))), 'image/jpeg', 0.85))
}

function Radek({ c, url, souhlas }: { c: Clovek; url: string | null; souhlas: boolean }) {
  const vstup = useRef<HTMLInputElement>(null)
  const { chyba, pracuji, spustit } = useAkce()

  function nahrat(f: File | undefined) {
    if (!f) return
    spustit(async () => {
      const fd = new FormData()
      fd.set('staffId', c.id)
      fd.set('foto', new File([await zmensit(f)], 'foto.jpg', { type: 'image/jpeg' }))
      return nahratFotku(fd)
    })
  }

  return (
    <li className="flex items-center gap-3 py-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- podepsaná URL ze Supabase, bez optimalizace
        <img src={url} alt="" className="h-10 w-10 rounded-full object-cover" />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-xs text-gray-400 dark:bg-stone-800">—</span>
      )}
      <span className="min-w-40 text-sm text-gray-800 dark:text-stone-200">{c.jmeno}</span>
      <span className={`text-xs ${souhlas ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
        {souhlas ? 'souhlas s fotkou ✓' : 'bez souhlasu — na webu se neukáže'}
      </span>
      <input ref={vstup} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => nahrat(e.target.files?.[0])} />
      <button type="button" disabled={pracuji} onClick={() => vstup.current?.click()} className="ml-auto text-sm text-violet-700 hover:underline disabled:opacity-50 dark:text-violet-400">
        {pracuji ? 'Nahrávám…' : url ? 'Změnit' : 'Nahrát'}
      </button>
      {url && (
        <button type="button" disabled={pracuji} onClick={() => spustit(() => smazatFotku(c.id))} className="text-sm text-gray-500 hover:underline">
          Odebrat
        </button>
      )}
      {chyba && <span className="text-sm text-red-600">{chyba}</span>}
    </li>
  )
}

export function FotkyForm({ lide, urls, souhlas }: { lide: Clovek[]; urls: Record<string, string>; souhlas: string[] }) {
  const maSouhlas = new Set(souhlas)
  return (
    <ul className="divide-y divide-gray-100 dark:divide-stone-800">
      {lide.map((c) => (
        <Radek key={c.id} c={c} url={urls[c.id] ?? null} souhlas={maSouhlas.has(c.id)} />
      ))}
    </ul>
  )
}

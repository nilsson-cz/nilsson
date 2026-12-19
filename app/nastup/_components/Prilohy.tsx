'use client'

// app/nastup/_components/Prilohy.tsx
// Přílohy osobního dotazníku (TRD Zaměstnanci F1 §6): soubor jde z prohlížeče
// rovnou do privátního bucketu přes signed upload URL, server pak ověří
// velikost a typ a založí řádek zamestnanec_priloha.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { odkazNaPrilohu, potvrditPrilohu, pripravPrilohu, smazatPrilohu } from '@/app/actions/nastup'

export type PrilohaRadek = { id: string; druh: string; nazev_souboru: string | null; velikost: number | null }

const MAX_B = 10 * 1024 * 1024
const TYPY = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

function velikost(b: number | null): string {
  if (!b) return ''
  return b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} kB`
}

export default function Prilohy({ nastupId, prilohy, druhy, editovatelne }: {
  nastupId: string
  prilohy: PrilohaRadek[]
  druhy: Record<string, string>
  editovatelne: boolean
}) {
  const router = useRouter()
  const [druh, setDruh] = useState('')
  const [soubor, setSoubor] = useState<File | null>(null)
  const [pracuji, setPracuji] = useState(false)
  const [chyba, setChyba] = useState<string | null>(null)
  const [klic, setKlic] = useState(0) // reset <input type=file>

  async function nahrat() {
    setChyba(null)
    if (!druh) return setChyba('Vyberte, o jaký doklad jde.')
    if (!soubor) return setChyba('Vyberte soubor.')
    if (!TYPY.includes(soubor.type)) return setChyba('Nahrát jde PDF nebo obrázek (JPG, PNG, WEBP).')
    if (soubor.size > MAX_B) return setChyba('Soubor je větší než 10 MB.')
    setPracuji(true)
    try {
      const p = await pripravPrilohu(nastupId, { mime: soubor.type, velikost: soubor.size })
      if (!p.ok) throw new Error(p.chyba)
      const { error } = await createClient().storage.from('zamestnanci')
        .uploadToSignedUrl(p.data.path, p.data.token, soubor, { contentType: soubor.type })
      if (error) throw new Error(`Nahrání selhalo: ${error.message}`)
      const r = await potvrditPrilohu(nastupId, { cesta: p.data.path, druh, nazev: soubor.name })
      if (!r.ok) throw new Error(r.chyba)
      setSoubor(null); setDruh(''); setKlic((k) => k + 1)
      router.refresh()
    } catch (e) {
      setChyba((e as Error).message)
    } finally {
      setPracuji(false)
    }
  }

  async function stahnout(id: string) {
    const r = await odkazNaPrilohu(id)
    if (r.ok) window.open(r.data.url, '_blank', 'noopener')
    else setChyba(r.chyba)
  }

  async function smazat(id: string) {
    if (!window.confirm('Smazat přílohu?')) return
    const r = await smazatPrilohu(nastupId, id)
    if (r.ok) router.refresh()
    else setChyba(r.chyba)
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-(--portal-text-subtle)">
        Sken nebo fotka dokladu: o vzdělání, výpis z rejstříku trestů, vstupní lékařská prohlídka,
        zápočtový list. Co zatím nemáte, můžete donést i později.
      </p>
      {prilohy.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {prilohy.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <span>
                <span className="font-medium text-gray-800">{druhy[p.druh] ?? p.druh}</span>
                <span className="text-gray-500"> · {p.nazev_souboru ?? 'soubor'} {velikost(p.velikost)}</span>
              </span>
              <span className="flex gap-3 text-xs">
                <button type="button" onClick={() => stahnout(p.id)} className="text-(--portal-accent) hover:underline">Zobrazit</button>
                {editovatelne && <button type="button" onClick={() => smazat(p.id)} className="text-red-600 hover:underline">Smazat</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {editovatelne && (
        <div className="flex flex-wrap items-end gap-2">
          <select value={druh} onChange={(e) => setDruh(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white">
            <option value="">Druh dokladu…</option>
            {Object.entries(druhy).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input key={klic} type="file" accept=".pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setSoubor(e.target.files?.[0] ?? null)} className="text-sm" />
          <button type="button" onClick={nahrat} disabled={pracuji}
            className="px-4 py-2 rounded-lg border border-(--portal-border) text-sm text-(--portal-text) hover:bg-(--portal-bg) disabled:opacity-50">
            {pracuji ? 'Nahrávám…' : 'Nahrát'}
          </button>
        </div>
      )}
      {chyba && <p className="text-xs text-red-600">{chyba}</p>}
    </div>
  )
}

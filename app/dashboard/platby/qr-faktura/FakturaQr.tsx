'use client'

// Nahrání faktury (PDF/A) → vytěžené platební údaje → QR platba (SPAYD).
// Kontrola člověkem (lib/faktura-kontrola.ts):
//  - faktura se zobrazí vedle formuláře (jen v prohlížeči, nikam se neukládá),
//  - pole jsou barevně podle jistoty; odhad z textu / nesoulad / chybějící údaj
//    musí člověk odkliknout nebo opravit,
//  - QR se ukáže až po potvrzení „údaje odpovídají faktuře“; jakákoli změna
//    údajů potvrzení zruší (potvrzení je vázané na konkrétní SPAYD řetězec).

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { czIban, parseCzAccount, spayd } from '@/lib/spayd'
import type { FakturaVytezeni } from '@/lib/faktura-parse'
import {
  BLOKUJICI, NEUTRAL, PRAZDNE_POLE, zVytezeni,
  type Klic, type Nesoulad, type Pole, type Stav,
} from '@/lib/faktura-kontrola'

function sestav(p: Pole): { text: string | null; castka: number | null; chyba: string | null } {
  let iban = p.iban.replace(/\s/g, '').toUpperCase()
  if (!iban) {
    if (!p.ucet && !p.kodBanky) return { text: null, castka: null, chyba: 'Chybí číslo účtu nebo IBAN.' }
    const acc = parseCzAccount(p.ucet, p.kodBanky)
    if (!acc) return { text: null, castka: null, chyba: 'Neplatné číslo účtu (kontrolní součet / kód banky).' }
    iban = czIban(acc)
  } else if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) {
    return { text: null, castka: null, chyba: 'Neplatný IBAN.' }
  }
  const castka = p.castka.trim() ? Number(p.castka.replace(/\s/g, '').replace(',', '.')) : undefined
  if (castka !== undefined && !(castka > 0)) return { text: null, castka: null, chyba: 'Částka musí být kladné číslo.' }
  return { text: spayd({ iban, amount: castka, vs: p.vs, ss: p.ss, message: p.zprava }), castka: castka ?? null, chyba: null }
}

const STYL: Record<Stav, { ram: string; popis: string | null }> = {
  isdoc: { ram: 'border-emerald-400 bg-emerald-50', popis: 'z ISDOC přílohy' },
  text: { ram: 'border-amber-400 bg-amber-50', popis: 'odhad z textu — zkontroluj' },
  konflikt: { ram: 'border-red-500 bg-red-50', popis: 'ISDOC a text faktury se liší!' },
  chybi: { ram: 'border-red-400 bg-red-50', popis: 'nenalezeno — doplň nebo potvrď prázdné' },
  overeno: { ram: 'border-emerald-400 bg-white', popis: 'zkontrolováno' },
  rucne: { ram: 'border-sky-400 bg-white', popis: 'zadáno ručně' },
  neutral: { ram: 'border-stone-300 bg-white', popis: null },
}

const POPIS_NESOULADU: Record<Nesoulad['pole'], string> = { ucet: 'Účet', castka: 'Částka', vs: 'Variabilní symbol' }

const kc = (n: number) => new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' }).format(n)

export default function FakturaQr() {
  const [pole, setPole] = useState<Pole>(PRAZDNE_POLE)
  const [stav, setStav] = useState<Record<Klic, Stav>>(NEUTRAL)
  const [vytezeni, setVytezeni] = useState<FakturaVytezeni | null>(null)
  const [ns, setNs] = useState<Nesoulad[]>([])
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [nahravam, setNahravam] = useState(false)
  const [chybaUpload, setChybaUpload] = useState<string | null>(null)
  const [potvrzeno, setPotvrzeno] = useState<string | null>(null)
  const [qrState, setQrState] = useState<{ pro: string; url: string } | null>(null)
  const urlRef = useRef<string | null>(null)

  const { text, castka, chyba } = sestav(pole)
  const nevyreseno = (Object.keys(stav) as Klic[]).filter((k) => BLOKUJICI.has(stav[k]))
  const jePotvrzeno = !!text && potvrzeno === text
  const qr = jePotvrzeno && qrState?.pro === text ? qrState.url : null

  useEffect(() => {
    if (!text || !jePotvrzeno) return
    let aktivni = true
    QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 1, width: 320 })
      .then((url) => { if (aktivni) setQrState({ pro: text, url }) })
    return () => { aktivni = false }
  }, [text, jePotvrzeno])

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current) }, [])

  async function nahraj(file: File) {
    setNahravam(true); setChybaUpload(null); setVytezeni(null); setPotvrzeno(null)
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = URL.createObjectURL(file)
    setPdfUrl(urlRef.current)
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch('/api/faktura-qr', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`)
      const v = json as FakturaVytezeni
      const z = zVytezeni(v)
      setVytezeni(v); setPole(z.pole); setStav(z.stav); setNs(z.nesoulady)
    } catch (e) {
      setChybaUpload(e instanceof Error ? e.message : 'Chyba nahrávání')
      setPole(PRAZDNE_POLE); setStav(NEUTRAL); setNs([])
    } finally {
      setNahravam(false)
    }
  }

  const zmen = (k: Klic, v: string) => {
    setPole({ ...pole, [k]: v })
    setStav({ ...stav, [k]: 'rucne' })
  }
  const odklikni = (k: Klic) => setStav({ ...stav, [k]: 'overeno' })

  const field = (k: Klic, label: string, placeholder = '') => {
    const s = stav[k]
    return (
      <label className="block text-sm">
        <span className="text-stone-600">{label}</span>
        <div className="flex gap-1">
          <input className={`w-full rounded border px-2 py-1 text-sm ${STYL[s].ram}`} value={pole[k]} placeholder={placeholder}
            onChange={(e) => zmen(k, e.target.value)} />
          {BLOKUJICI.has(s) && (
            <button type="button" onClick={() => odklikni(k)} title="Hodnota odpovídá faktuře"
              className="shrink-0 rounded border border-stone-300 bg-white px-2 text-xs text-stone-700 hover:bg-stone-100">
              {s === 'chybi' && !pole[k] ? 'Nechat prázdné' : '✓ Sedí'}
            </button>
          )}
        </div>
        {STYL[s].popis && <span className="text-xs text-stone-500">{STYL[s].popis}</span>}
      </label>
    )
  }

  const zdroj = vytezeni?.isdoc ?? vytezeni?.text

  return (
    <div className="space-y-6">
      <label
        className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-stone-300 p-6 text-sm text-stone-500 hover:border-stone-500"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) nahraj(f) }}
      >
        {nahravam ? 'Čtu fakturu…' : 'Přetáhni sem PDF faktury nebo klikni a vyber soubor'}
        <input type="file" accept="application/pdf,.pdf" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) nahraj(f); e.target.value = '' }} />
      </label>

      {chybaUpload && <p className="text-sm text-red-600">{chybaUpload}</p>}

      <div className={`grid gap-6 ${pdfUrl ? 'lg:grid-cols-2' : ''}`}>
        {pdfUrl && (
          <iframe src={pdfUrl} title="Nahraná faktura" className="h-[720px] w-full rounded border border-stone-200" />
        )}

        <div className="space-y-4">
          {vytezeni && (
            <p className="text-xs text-stone-500">
              Zdroj: {vytezeni.isdoc ? 'ISDOC příloha (strojově čitelná data)' : 'text PDF (odhad — vše zkontroluj)'}
              {zdroj?.dodavatel && <> · Dodavatel: {zdroj.dodavatel}</>}
              {zdroj?.splatnost && <> · Splatnost: {zdroj.splatnost}</>}
              {zdroj?.mena && zdroj.mena !== 'CZK' && <span className="text-amber-600"> · Měna {zdroj.mena} — QR je jen v CZK!</span>}
            </p>
          )}

          {ns.length > 0 && (
            <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-medium">Příloha ISDOC nesouhlasí s textem faktury</p>
              <p className="mb-1 text-xs">Může jít o chybu vystavovatele i o podvrh přílohy. Ověř údaje podle vytištěné faktury, případně u dodavatele.</p>
              <ul className="list-disc pl-5 text-xs">
                {ns.map((n) => (
                  <li key={n.pole}>{POPIS_NESOULADU[n.pole]}: ISDOC <b>{n.isdoc}</b> × text <b>{n.text}</b></li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {field('ucet', 'Číslo účtu', '19-2000145399')}
            {field('kodBanky', 'Kód banky', '0800')}
            <div className="col-span-2">{field('iban', 'IBAN (místo účtu)', 'CZ…')}</div>
            {field('castka', 'Částka (Kč)')}
            {field('vs', 'Variabilní symbol')}
            {field('ss', 'Specifický symbol')}
            {field('zprava', 'Zpráva pro příjemce')}
          </div>

          {castka != null && (
            <p className="text-center text-3xl font-semibold tabular-nums tracking-tight">{kc(castka)}</p>
          )}

          <div className="flex flex-col items-center gap-2">
            {qr ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- data: URL, next/image nedává smysl */}
                <img src={qr} alt="QR platba" width={240} height={240} />
                <a href={qr} download="qr-platba.png" className="text-xs text-stone-500 underline">Stáhnout PNG</a>
                <button type="button" onClick={() => setPotvrzeno(null)} className="text-xs text-stone-400 hover:text-stone-600">
                  Zrušit potvrzení
                </button>
              </>
            ) : (
              <div className="flex min-h-[160px] w-full flex-col items-center justify-center gap-3 rounded bg-stone-100 p-4 text-center text-sm text-stone-600">
                {chyba ? (
                  <span>{chyba}</span>
                ) : nevyreseno.length > 0 ? (
                  <span>Nejdřív projdi zvýrazněná pole ({nevyreseno.length}) — oprav je, nebo potvrď „✓ Sedí“.</span>
                ) : (
                  <>
                    {potvrzeno && potvrzeno !== text && <span className="text-xs text-amber-700">Údaje se změnily — potvrzení bylo zrušeno.</span>}
                    <button type="button" onClick={() => setPotvrzeno(text)}
                      className="rounded bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700">
                      Zkontroloval(a) jsem údaje proti faktuře
                    </button>
                    <span className="text-xs text-stone-500">QR se zobrazí až po potvrzení.</span>
                  </>
                )}
              </div>
            )}
          </div>
          {text && jePotvrzeno && <code className="block break-all rounded bg-stone-50 p-2 text-xs text-stone-600">{text}</code>}
        </div>
      </div>
    </div>
  )
}

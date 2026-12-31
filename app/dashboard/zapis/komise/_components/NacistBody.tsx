'use client'

import { useState } from 'react'
import { nacistBody } from '@/app/actions/enrollment-komise'
import { Chyba, pole, tlacitkoHlavni } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'

export default function NacistBody({ clenove }: { clenove: { id: string; jmeno: string }[] }) {
  const [clenId, setClenId] = useState('')
  const [text, setText] = useState('')
  const [zprava, setZprava] = useState<string | null>(null)
  const { pending, error, spustit } = useAkce()

  function nacist() {
    setZprava(null)
    const jmeno = clenove.find((c) => c.id === clenId)?.jmeno ?? ''
    spustit(() => nacistBody(clenId, text), (d) => {
      setText('')
      setClenId('')
      setZprava(`${jmeno}: uloženy body ${d?.ulozeno ?? 0} dětí.${d?.chybi.length ? ` Bez bodů zůstávají: ${d.chybi.join(', ')}.` : ''}`)
    })
  }

  return (
    <div className="space-y-3">
      <select aria-label="Čí body načíst" value={clenId} onChange={(e) => setClenId(e.target.value)} className={pole}>
        <option value="">Čí body…</option>
        {clenove.map((c) => <option key={c.id} value={c.id}>{c.jmeno}</option>)}
      </select>
      <textarea
        aria-label="Zkopírované buňky z tabulky" rows={6} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Sem vložte celý list tabulky (Ctrl+A, Ctrl+C v listu člena)" className={`${pole} w-full font-mono`}
      />
      <button type="button" className={tlacitkoHlavni} disabled={pending || !clenId || !text.trim()} onClick={nacist}>
        {pending ? 'Načítám…' : 'Načíst body'}
      </button>
      {zprava && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{zprava}</p>}
      <Chyba text={error} />
    </div>
  )
}

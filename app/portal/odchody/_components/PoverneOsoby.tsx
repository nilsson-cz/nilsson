'use client'

/**
 * Osoby pověřené vyzvedáváním — jeden seznam pro celou rodinu.
 * U každé osoby rodič zaškrtne děti, kterých se týká (výchozí: všechny).
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ulozitPoverenouOsobu, odebratPoverenouOsobu } from '@/app/actions/odchody'
import type { OdchodDite, PoverenaOsoba } from '@/lib/odchody'

/** id = null → nová osoba */
type Draft = { id: string | null; jmeno: string; telefon: string; vztah: string; deti: string[] }

export default function PoverneOsoby({ osoby, deti }: { osoby: PoverenaOsoba[]; deti: OdchodDite[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)

  const jmenoDitete = (id: string) => deti.find((d) => d.student_id === id)?.first_name ?? ''
  const viceDeti = deti.length > 1

  function novy() {
    setDraft({ id: null, jmeno: '', telefon: '', vztah: '', deti: deti.map((d) => d.student_id) })
    setError(null)
  }

  function upravit(o: PoverenaOsoba) {
    setDraft({ id: o.id, jmeno: o.jmeno, telefon: o.telefon, vztah: o.vztah ?? '', deti: o.deti })
    setError(null)
  }

  function prepnoutDite(id: string) {
    if (!draft) return
    const ma = draft.deti.includes(id)
    setDraft({ ...draft, deti: ma ? draft.deti.filter((x) => x !== id) : [...draft.deti, id] })
  }

  function ulozit() {
    if (!draft) return
    setError(null)
    if (!draft.jmeno.trim() || !draft.telefon.trim()) return setError('Vyplňte jméno i telefon.')
    if (draft.deti.length === 0) return setError('Vyberte aspoň jedno dítě.')
    startTransition(async () => {
      const res = await ulozitPoverenouOsobu({
        id: draft.id ?? undefined,
        jmeno: draft.jmeno,
        telefon: draft.telefon,
        vztah: draft.vztah,
        studentIds: draft.deti,
      })
      if (!res.success) return setError(res.error)
      setDraft(null)
      router.refresh()
    })
  }

  function odebrat(o: PoverenaOsoba) {
    if (!confirm(`Opravdu odebrat ${o.jmeno} ze seznamu osob, které mohou vyzvedávat?`)) return
    setError(null)
    startTransition(async () => {
      const res = await odebratPoverenouOsobu(o.id)
      if (!res.success) return setError(res.error)
      if (draft?.id === o.id) setDraft(null)
      router.refresh()
    })
  }

  const formular = draft && (
    <div className="rounded-lg border border-(--portal-border) p-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Jméno a příjmení"
          value={draft.jmeno}
          onChange={(e) => setDraft({ ...draft, jmeno: e.target.value })}
          className="flex-1 min-w-44 border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
          autoFocus
        />
        <input
          type="tel"
          placeholder="Telefon"
          value={draft.telefon}
          onChange={(e) => setDraft({ ...draft, telefon: e.target.value })}
          className="w-36 border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
        />
        <input
          type="text"
          placeholder="Vztah (např. babička)"
          value={draft.vztah}
          onChange={(e) => setDraft({ ...draft, vztah: e.target.value })}
          className="w-44 border border-(--portal-border-md) rounded-lg px-2 py-1.5 text-sm bg-(--portal-surface)"
        />
      </div>
      {viceDeti && (
        <div className="flex flex-wrap gap-3 text-sm text-(--portal-text-muted)">
          <span className="text-xs text-(--portal-text-subtle) self-center">Může vyzvedávat:</span>
          {deti.map((d) => (
            <label key={d.student_id} className="flex items-center gap-1.5">
              <input type="checkbox" checked={draft.deti.includes(d.student_id)} onChange={() => prepnoutDite(d.student_id)} />
              {d.first_name}
            </label>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <button
          onClick={ulozit}
          disabled={isPending}
          className="text-sm px-3 py-1.5 rounded-lg bg-(--portal-accent) text-white hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? 'Ukládám…' : 'Uložit'}
        </button>
        <button
          onClick={() => { setDraft(null); setError(null) }}
          disabled={isPending}
          className="text-sm px-3 py-1.5 rounded-lg border border-(--portal-border-md) text-(--portal-text-muted) disabled:opacity-50"
        >
          Zrušit
        </button>
      </div>
    </div>
  )

  return (
    <section className="portal-card p-4 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-(--portal-text)">Kdo může dítě vyzvedávat</h2>
        <p className="text-xs text-(--portal-text-subtle) mt-0.5">
          Kromě zákonných zástupců. {viceDeti ? 'Jeden seznam pro všechny vaše děti — u každé osoby zvolte, koho smí vyzvednout. ' : ''}
          Osoba se ve škole může prokázat dokladem totožnosti.
        </p>
      </div>

      {osoby.length === 0 && !draft && (
        <p className="text-sm text-(--portal-text-subtle) italic">Nikdo další není uveden.</p>
      )}

      {osoby.length > 0 && (
        <ul className="divide-y divide-(--portal-border)">
          {osoby.map((o) =>
            draft?.id === o.id ? (
              <li key={o.id} className="py-2">{formular}</li>
            ) : (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm text-(--portal-text) truncate">
                    {o.jmeno}
                    {o.vztah && <span className="text-(--portal-text-subtle)"> · {o.vztah}</span>}
                  </p>
                  <p className="text-xs text-(--portal-text-subtle)">
                    {o.telefon}
                    {viceDeti && ` · ${o.deti.map(jmenoDitete).filter(Boolean).join(', ')}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3">
                  <button onClick={() => upravit(o)} disabled={isPending} className="text-xs text-(--portal-text-muted) hover:text-(--portal-text) disabled:opacity-50">
                    Upravit
                  </button>
                  <button onClick={() => odebrat(o)} disabled={isPending} className="text-xs text-(--portal-danger) disabled:opacity-50">
                    Odebrat
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}

      {draft?.id === null && formular}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
      )}

      {!draft && (
        <button type="button" onClick={novy} disabled={isPending} className="text-sm text-(--portal-accent) hover:underline disabled:opacity-50">
          + přidat osobu
        </button>
      )}
    </section>
  )
}

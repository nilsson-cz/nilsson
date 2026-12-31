// Drobné společné prvky stránek Komise a Výsledky.
import Link from 'next/link'

export const tlacitko =
  'rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50'
export const tlacitkoHlavni =
  'rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 transition-colors disabled:opacity-50'
export const pole = 'rounded-lg border border-gray-200 px-3 py-1.5 text-sm'

export function Karta({ nadpis, children }: { nadpis: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
      <h2 className="text-base font-semibold text-gray-900">{nadpis}</h2>
      {children}
    </section>
  )
}

export function Chyba({ text }: { text: string | null }) {
  if (!text) return null
  return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{text}</p>
}

export function Hlavicka({ nadpis, popis }: { nadpis: string; popis: string }) {
  return (
    <div>
      <Link href="/dashboard/zapis" className="text-sm text-gray-400 hover:text-gray-600">← Postup zápisu</Link>
      <h1 className="mt-1 text-2xl font-semibold text-gray-900">{nadpis}</h1>
      <p className="mt-0.5 text-sm text-gray-500">{popis}</p>
    </div>
  )
}

export function JenReditel() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
        Tato sekce je dostupná pouze pro ředitele.
      </div>
    </div>
  )
}

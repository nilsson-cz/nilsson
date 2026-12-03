import type { Metadata } from 'next'
import Link from 'next/link'
import { RychleOdejit } from './RychleOdejit'

// Veřejná část schránky důvěry (PRD §3, TRD §5.1).
// Generický titulek, žádné náhledy, nic se neindexuje. Žádná analytika.

export const metadata: Metadata = {
  title: 'Schránka – ZŠ Vilekula',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
}

export default function DuveraLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal-layout min-h-screen bg-(--portal-bg) text-(--portal-text)">
      <div className="border-b border-(--portal-border) bg-(--portal-surface)">
        <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
          <p className="text-(--portal-text-muted)">
            <strong className="text-(--portal-text)">Potřebuješ pomoc hned?</strong>{' '}
            Linka bezpečí <a href="tel:116111" className="font-semibold underline">116 111</a> (zdarma, nonstop) ·{' '}
            záchranka <a href="tel:155" className="font-semibold underline">155</a> · policie{' '}
            <a href="tel:158" className="font-semibold underline">158</a>
          </p>
          <RychleOdejit />
        </div>
      </div>
      <main className="mx-auto max-w-xl px-4 py-8 space-y-6">{children}</main>
      <footer className="mx-auto max-w-xl px-4 pb-10 text-xs text-(--portal-text-subtle) space-x-3">
        <Link href="/duvera" className="underline">Napsat zprávu</Link>
        <Link href="/duvera/odpoved" className="underline">Mám kód</Link>
        <Link href="/duvera/pravidla" className="underline">Jak schránka funguje</Link>
        <Link href="/duvera/zpravy" className="underline">Měsíční zprávy</Link>
      </footer>
    </div>
  )
}

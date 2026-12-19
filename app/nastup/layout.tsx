import Link from 'next/link'

// app/nastup/layout.tsx
// Veřejný shell nástupu nového zaměstnance (modul Zaměstnanci F1). Stejně jako
// /zapis NEvyžaduje roli — sem přichází člověk, který ještě není ve staff.
// Mimo matcher proxy.ts; každá stránka si přihlášení hlídá sama.
// Scope „portal-layout" jen kvůli sdíleným CSS tokenům z globals.css.

export const metadata = { title: 'Nástup — ZŠ Vilekula Teplice' }

export default function NastupLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal-layout min-h-screen bg-(--portal-bg) flex flex-col">
      <header className="border-b border-(--portal-border) bg-(--portal-surface)">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/nastup" className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-(--portal-accent-subtle) text-(--portal-accent) font-semibold">
              V
            </span>
            <span className="text-sm font-semibold text-(--portal-text)">
              ZŠ Vilekula Teplice · Nástup
            </span>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 py-6">{children}</div>
      </main>

      <footer className="border-t border-(--portal-border) bg-(--portal-surface)">
        <div className="max-w-3xl mx-auto px-4 py-4 text-xs text-(--portal-text-subtle)">
          ZŠ Vilekula Teplice · S nástupem vám pomůže ředitel školy.
        </div>
      </footer>
    </div>
  )
}

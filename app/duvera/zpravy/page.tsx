import { connection } from 'next/server'
import Link from 'next/link'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { zverejneneZpravy } from '@/lib/duvera/zprava-data'
import { ZpravaObsah } from './ZpravaObsah'

// Veřejné měsíční zprávy schránky důvěry (metodika: transparentnost, krok 7).
// Jen souhrnná čísla; čte server (tabulka nemá politiky pro anon).

export default async function ZpravyPage() {
  await connection()
  const zpravy = await zverejneneZpravy(createSupabaseAdmin(), 12)

  return (
    <>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Co se se zprávami děje</h1>
        <p className="text-(--portal-text-muted)">
          Každý měsíc tu zveřejníme, kolik zpráv do schránky přišlo, čeho se týkaly a jak se řeší. Jen čísla — nikdy
          obsah ani to, kdo psal. Témata s méně než 3 zprávami sčítáme dohromady.
        </p>
      </header>
      {zpravy.length === 0 ? (
        <p className="portal-card px-5 py-6 text-(--portal-text-muted)">Zatím tu žádná zpráva není.</p>
      ) : (
        zpravy.map((z) => (
          <article key={z.mesic} className="portal-card px-5 py-5">
            <ZpravaObsah data={z.data} komentar={z.komentar} />
          </article>
        ))
      )}
      <p className="text-sm">
        <Link href="/duvera" className="underline">Napsat zprávu</Link>
      </p>
    </>
  )
}

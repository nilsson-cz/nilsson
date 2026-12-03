import { nazevMesice, type DataZpravy } from '@/lib/duvera/mesicni-zprava'

// Obsah měsíční zprávy schránky důvěry — sdílí veřejná stránka /duvera/zpravy
// i náhled pro metodika. Jen souhrnná čísla (lib/duvera/mesicni-zprava.ts).

function zpravy(n: number): string {
  return n === 1 ? 'zpráva' : n >= 2 && n <= 4 ? 'zprávy' : 'zpráv'
}

export function ZpravaObsah({ data: z, komentar }: { data: DataZpravy; komentar: string | null }) {
  const radek = 'flex justify-between border-b border-black/10 py-1 dark:border-white/10'
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold capitalize">{nazevMesice(z.mesic)}</h2>
      {z.celkem === 0 ? (
        <p>
          Tento měsíc schránka zůstala prázdná. Je tu ale pořád pro tebe — když tě něco trápí, máš nápad nebo chceš
          něco pochválit, napiš.
        </p>
      ) : (
        <>
          <p>
            <strong className="text-2xl">{z.celkem}</strong> {zpravy(z.celkem)} (přes web {z.web}, na papíře {z.papir})
          </p>
          <div>
            <p className="mb-1 text-sm font-semibold">Čeho se týkaly</p>
            <ul className="text-sm">
              {z.temata.map((t) => (
                <li key={t.nazev} className={radek}><span>{t.nazev}</span><span>{t.pocet}</span></li>
              ))}
              {z.dalsiTemata > 0 && (
                <li className={radek}><span>{z.temata.length ? 'Další témata' : 'Různá témata'}</span><span>{z.dalsiTemata}</span></li>
              )}
              {z.vyrazeno > 0 && (
                <li className={radek}><span>Vyřazeno jako nevhodné</span><span>{z.vyrazeno}</span></li>
              )}
            </ul>
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold">Jak se řeší</p>
            <ul className="text-sm">
              <li className={radek}><span>Vyřešeno a uzavřeno</span><span>{z.vyreseno}</span></li>
              <li className={radek}><span>Ještě se řeší</span><span>{z.resiSe}</span></li>
            </ul>
            {z.medianDnuReakce !== null && (
              <p className="mt-2 text-sm">
                Na zprávy z webu jsme obvykle odpověděli do {Math.max(1, Math.ceil(z.medianDnuReakce))}{' '}
                {Math.ceil(z.medianDnuReakce) <= 1 ? 'dne' : 'dnů'}.
              </p>
            )}
          </div>
        </>
      )}
      {z.starsiOtevrene > 0 && <p className="text-sm">Z dřívějších měsíců se ještě řeší: {z.starsiOtevrene}.</p>}
      {komentar && <p className="whitespace-pre-wrap rounded-lg bg-black/5 px-3 py-2 text-sm dark:bg-white/5">{komentar}</p>}
    </div>
  )
}

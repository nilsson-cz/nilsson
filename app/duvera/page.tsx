import { connection } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { sifrovaniPripraveno } from '@/lib/duvera/crypto'
import { nactiLidi, nactiTridy } from '@/lib/duvera/data'
import { fotkyProFormular } from '@/lib/duvera/fotky'
import { FormularPodnetu } from './FormularPodnetu'
import { MimoProvoz } from './MimoProvoz'

// Nový podnět do schránky důvěry (PRD §5.1). Bez přihlášení; NEčte session.

export default async function DuveraPage() {
  await connection() // seznam zaměstnanců vždy aktuální, nikdy z buildu
  if (!sifrovaniPripraveno() || !process.env.DUVERA_CODE_PEPPER) return <MimoProvoz />

  const admin = createSupabaseAdmin()
  const [lide, tridy] = await Promise.all([nactiLidi(admin), nactiTridy(admin)])

  // Do prohlížeče jen jména a popisky — žádné e-maily ani role.
  const zamestnanci = lide.vsichni.map(({ id, jmeno, popisek }) => ({ id, jmeno, popisek }))
  // Fotky jen u užšího seznamu a jen se souhlasem staff_media; podepsané URL na 1 h.
  const fotky = await fotkyProFormular(admin, lide.uzkySeznam).catch(() => ({}))

  return (
    <>
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold">Tady můžeš napsat, co tě trápí</h1>
        <p className="text-(--portal-text-muted)">
          Nemusíš psát své jméno. Zprávu si přečte jen ten, koho si vybereš, a ještě jeden člověk ze školy —
          aby se nic neztratilo, i když je někdo nemocný nebo na výletě.
        </p>
        <p className="text-(--portal-text-muted)">
          Když nám napíšeš, že ti někdo ubližuje nebo že jsi v nebezpečí, budeme ti chtít pomoct. Někdy u toho musí
          pomoct i další dospělí. <strong className="text-(--portal-text)">Vždycky ti řekneme, co se děje.</strong>
        </p>
        <p className="text-sm text-(--portal-text-subtle)">
          Odpovídáme ve školní dny, obvykle do 2 dnů. Schránka není linka pro akutní pomoc — na tu je Linka bezpečí
          116 111.
        </p>
      </header>
      <FormularPodnetu
        zamestnanci={zamestnanci}
        uzkySeznam={lide.uzkySeznam}
        fotky={fotky}
        tridy={tridy}
        maxVyloucenych={lide.maxVyloucenych}
      />
    </>
  )
}

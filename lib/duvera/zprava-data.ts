import 'server-only'

// lib/duvera/zprava-data.ts
// Načtení dat pro měsíční zprávu schránky důvěry (migrace 191). Admin klient:
// zpráva je souhrnná a veřejná, počítá VŠECHNY podněty (i ty, kde je
// zveřejňující vyloučen) — dovnitř nejde nic kromě počtů.

import type { Admin } from './data'
import { dalsiMesic, precistData, sestavZpravu, type DataZpravy } from './mesicni-zprava'

export async function vypocitejZpravu(admin: Admin, mesic: string): Promise<DataZpravy> {
  const [{ data: podnety }, { count: starsi }] = await Promise.all([
    admin
      .from('duvera_podnet')
      .select('zdroj, tema, stav, vyrazeno_at, prvni_reakce_at, created_at')
      .gte('prijato_datum', mesic)
      .lt('prijato_datum', dalsiMesic(mesic)),
    admin
      .from('duvera_podnet')
      .select('id', { count: 'exact', head: true })
      .lt('prijato_datum', mesic)
      .neq('stav', 'uzavreno')
      .is('anonymizovano_at', null),
  ])
  return sestavZpravu(
    mesic,
    (podnety ?? []).map((p) => ({
      zdroj: p.zdroj,
      tema: p.tema,
      stav: p.stav,
      vyrazeno: Boolean(p.vyrazeno_at),
      hodinDoReakce:
        p.zdroj === 'web' && p.prvni_reakce_at ? (Date.parse(p.prvni_reakce_at) - Date.parse(p.created_at)) / 3_600_000 : null,
    })),
    starsi ?? 0,
  )
}

export interface ZverejnenaZprava {
  mesic: string
  data: DataZpravy
  komentar: string | null
  zverejneno: string
}

export async function zverejneneZpravy(admin: Admin, limit = 12): Promise<ZverejnenaZprava[]> {
  const { data } = await admin
    .from('duvera_mesicni_zprava')
    .select('mesic, data, komentar, zverejneno_at')
    .order('mesic', { ascending: false })
    .limit(limit)
  return (data ?? []).flatMap((z) => {
    const d = precistData(z.data)
    return d ? [{ mesic: z.mesic, data: d, komentar: z.komentar, zverejneno: z.zverejneno_at }] : []
  })
}

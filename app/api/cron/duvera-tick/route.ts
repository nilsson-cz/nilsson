// app/api/cron/duvera-tick/route.ts
// Denní tick schránky důvěry (TRD §9, F3). Volá pg_cron + pg_net (migrace 188)
// v pracovní dny ráno s Authorization: Bearer CRON_SECRET.
//
// Kroky (každý idempotentní, lze pustit víckrát za den):
//   1) dnes není školní den → lhůty se přeskočí (víkend, school_holidays),
//   2) připomínka: podnět čeká na školu ≥ lhuta_pripominka_dny → DM čtenářům, stupeň 1,
//   3) eskalace lhůty: ≥ lhuta_eskalace_dny a stupeň 1 → má-li podnět jediného
//      aktivního čtenáře, přidá se další (metodik / náhradník, NIKDY vyloučený)
//      a pisatel dostane systémovou zprávu; jinak znovu DM všem. Stupeň 2,
//   4) retence (F4): po smazat_po smaže obsah uzavřených podnětů, ponechá
//      metadata pro statistiku (RPC duvera_anonymizuj, migrace 189),
//   5) úklid limitů a ověřovacích kódů.
//
// Log bez id podnětů a bez jmen.

import { NextRequest, NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/cron-auth'
import { isWeekend } from '@/lib/school-calendar'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { dalsiCtenar } from '@/lib/duvera/ctenari'
import { dnesPraha, nactiLidi, nactiVolno, vlozSystemovouZpravu, type Admin, type Lide } from '@/lib/duvera/data'
import { datumPraha, krokLhuty, skolniDnyOd } from '@/lib/duvera/lhuty'
import { upozornitCtenare } from '@/lib/duvera/notify'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Eskalace lhůty jednoho podnětu. Vrací true, pokud přibyl čtenář. */
async function eskalovatLhutu(admin: Admin, podnetId: string, lide: Lide, dny: number): Promise<boolean> {
  const { data: ctenari } = await admin.from('duvera_ctenar').select('staff_id, role').eq('podnet_id', podnetId)
  const aktivniIds = new Set(lide.vsichni.map((z) => z.id))
  const vylouceni = (ctenari ?? []).filter((c) => c.role === 'vyloucen').map((c) => c.staff_id)
  const stavajici = (ctenari ?? []).filter((c) => c.role !== 'vyloucen').map((c) => c.staff_id)
  const aktivniCtenari = stavajici.filter((id) => aktivniIds.has(id))

  let novy: string | null = null
  if (aktivniCtenari.length <= 1) {
    novy = dalsiCtenar({ stavajici, vylouceni, metodici: lide.metodici, nahradnici: lide.nahradnici })
  }

  if (novy) {
    const { error } = await admin.from('duvera_ctenar').insert({ podnet_id: podnetId, staff_id: novy, role: 'nahradnik' })
    if (error) novy = null
  }
  if (novy) {
    const jmeno = lide.vsichni.find((z) => z.id === novy)?.jmeno ?? 'další pracovník školy'
    await vlozSystemovouZpravu(admin, podnetId, `Ke zprávě se přidal(a) ${jmeno}, aby odpověď nečekala dlouho.`)
    await admin.from('duvera_audit').insert({ podnet_id: podnetId, staff_id: null, akce: 'eskaloval', detail: { duvod: 'lhuta', staff_id: novy } })
    await upozornitCtenare(podnetId, 'eskalace', { jenStaffIds: [novy] })
    if (aktivniCtenari.length) await upozornitCtenare(podnetId, 'pripominka', { jenStaffIds: aktivniCtenari, dny })
  } else {
    await upozornitCtenare(podnetId, 'pripominka', { dny })
  }
  return Boolean(novy)
}

async function tick() {
  const admin = createSupabaseAdmin()
  const dnes = dnesPraha()
  const out = { dnes, skolniDen: false, cekajici: 0, pripominky: 0, eskalace: 0, pridanoCtenaru: 0, anonymizovano: 0, uklidPokusu: 0, uklidOvereni: 0 }

  // 1) Školní den?
  const { data: svatekDnes } = await admin.from('school_holidays').select('datum').eq('datum', dnes).maybeSingle()
  out.skolniDen = !isWeekend(dnes) && !svatekDnes

  if (out.skolniDen) {
    const { data: nast } = await admin.from('duvera_nastaveni').select('lhuta_pripominka_dny, lhuta_eskalace_dny').maybeSingle()
    const lhutaPripominka = nast?.lhuta_pripominka_dny ?? 2
    const lhutaEskalace = nast?.lhuta_eskalace_dny ?? 4

    const { data: otevrene } = await admin
      .from('duvera_podnet')
      .select('id, posledni_pisatel_at, posledni_skola_at, pripominka_stupen')
      .neq('stav', 'uzavreno')
      .is('anonymizovano_at', null)
      .not('posledni_pisatel_at', 'is', null)
      .lt('pripominka_stupen', 2)

    const cekajici = (otevrene ?? []).filter(
      (p) => p.posledni_pisatel_at && (!p.posledni_skola_at || p.posledni_skola_at < p.posledni_pisatel_at),
    )
    out.cekajici = cekajici.length

    if (cekajici.length) {
      const nejstarsi = cekajici.map((p) => datumPraha(p.posledni_pisatel_at!)).sort()[0]
      const [volno, lide] = await Promise.all([nactiVolno(admin, nejstarsi), nactiLidi(admin)])

      // 2) + 3) — postupně, ať se DM nezahltí a chyba jednoho podnětu nezastaví ostatní.
      for (const p of cekajici) {
        try {
          const dny = skolniDnyOd(datumPraha(p.posledni_pisatel_at!), dnes, volno)
          const krok = krokLhuty({ stupen: p.pripominka_stupen, dny, lhutaPripominka, lhutaEskalace })
          if (krok === 'nic') continue

          // Nejdřív posunout stupeň (podmíněně) — souběžný běh tak nepošle DM dvakrát.
          const novyStupen = krok === 'pripominka' ? 1 : 2
          const { data: posunuto } = await admin
            .from('duvera_podnet')
            .update({ pripominka_stupen: novyStupen })
            .eq('id', p.id)
            .eq('pripominka_stupen', p.pripominka_stupen)
            .select('id')
          if (!posunuto?.length) continue

          if (krok === 'pripominka') {
            await upozornitCtenare(p.id, 'pripominka', { dny })
            out.pripominky++
          } else {
            if (await eskalovatLhutu(admin, p.id, lide, dny)) out.pridanoCtenaru++
            out.eskalace++
          }
        } catch {
          console.error('[duvera-tick] podnět selhal')
        }
      }
    }
  }

  // 4) Retence (i o víkendu)
  const { data: anon, error: anonErr } = await admin.rpc('duvera_anonymizuj', { p_dnes: dnes })
  if (anonErr) console.error('[duvera-tick] retence selhala')
  out.anonymizovano = anon ?? 0

  // 5) Úklid (i o víkendu)
  const predDvemaDny = new Date(Date.now() - 2 * 86_400_000).toISOString()
  const predDnem = new Date(Date.now() - 86_400_000).toISOString()
  const { data: p1 } = await admin.from('duvera_pokus').delete().lt('okno', predDvemaDny).select('klic')
  const { data: p2 } = await admin.from('duvera_overeni').delete().lt('expires_at', predDnem).select('id')
  out.uklidPokusu = p1?.length ?? 0
  out.uklidOvereni = p2?.length ?? 0

  console.log(`[duvera-tick] ${JSON.stringify(out)}`)
  return out
}

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    return NextResponse.json({ ok: true, ...(await tick()) })
  } catch {
    console.error('[duvera-tick] selhalo')
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}

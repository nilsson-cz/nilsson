'use server'

// app/duvera/actions.ts
// Veřejné server actions schránky důvěry (TRD §5.2). Bez přihlášení.
//
// ZÁSADY:
//   - NIKDY nečíst přihlášení (žádné createSupabaseServerClient / auth.getUser)
//     → podnět nejde spojit s účtem rodiče ani zaměstnance.
//   - Kód pisatele přichází s každým voláním (drží ho jen stránka v paměti),
//     neukládá se, neloguje se, není v URL ani cookie.
//   - Chybný kód i vyčerpaný limit vrací STEJNOU hlášku.
//   - Žádné console.log s obsahem, kódem, IP ani id podnětu.

import { after } from 'next/server'
import { headers } from 'next/headers'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { overTurnstile } from '@/lib/turnstile'
import { generujKod, kodHmac, maTvarKodu, normalizujKod } from '@/lib/duvera/kod'
import { sifrovaniPripraveno, zasifruj } from '@/lib/duvera/crypto'
import { vyberCtenare } from '@/lib/duvera/ctenari'
import { LIMITY, KLIC_GLOBALNI, ipZHlavicek, klicZarizeni } from '@/lib/duvera/limity'
import {
  hadaniGlobalneZastaveno,
  limitVycerpan,
  nactiKonverzaciPisatele,
  nactiLidi,
  najdiPodnetPodleHmac,
  zaznamenejPokus,
  type Admin,
  type PodnetPisatele,
  type ZpravaPisatele,
} from '@/lib/duvera/data'
import { upozornitCtenare } from '@/lib/duvera/notify'

const MAX_TEXT = 5000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TYPY = ['zak', 'rodic', 'neuvedeno'] as const

const MIMO_PROVOZ =
  'Schránka je teď dočasně mimo provoz. Jestli potřebuješ pomoc hned, zavolej Linku bezpečí 116 111.'
const KOD_NEOVEREN = 'Kód se nepodařilo ověřit. Zkontroluj ho, nebo to zkus za pár minut znovu.'
const ZKUS_POZDEJI = 'Teď to nejde, zkus to prosím za chvíli znovu.'

export type Vysledek<T> = ({ ok: true } & T) | { ok: false; chyba: string }

export interface Konverzace {
  zpravy: ZpravaPisatele[]
  ctenari: string[]
  stav: PodnetPisatele['stav']
  navrhUzavrit: boolean
}

// ─── Pomocné ─────────────────────────────────────────────────────────────────

async function klicZTohotoRequestu(): Promise<string> {
  return klicZarizeni(ipZHlavicek(await headers()))
}

/** Turnstile: false = neplatný token (odmítnout), 'prisne' = služba nedostupná → propustit s přísnějším limitem. */
async function turnstile(token: string | null | undefined): Promise<true | false | 'prisne'> {
  const v = await overTurnstile(token)
  if (v.ok) return true
  if (v.duvod === 'nedostupny') return 'prisne'
  if (v.duvod === 'chybi_klic') {
    if (process.env.VERCEL_ENV === 'production') console.error('[duvera] chybí TURNSTILE_SECRET_KEY')
    return 'prisne'
  }
  return false
}

function cistyText(t: unknown): string | null {
  if (typeof t !== 'string') return null
  const s = t.replace(/\r\n/g, '\n').trim()
  return s.length >= 1 && s.length <= MAX_TEXT ? s : null
}

/** Ověří kód; chybný pokus započítá (zařízení i globálně). */
async function overKod(admin: Admin, kod: unknown): Promise<PodnetPisatele | null> {
  const klic = await klicZTohotoRequestu()
  if (
    (await limitVycerpan(admin, klic, 'kod_chyba', LIMITY.kodChyba)) ||
    (await hadaniGlobalneZastaveno(admin))
  ) {
    return null
  }
  const norm = typeof kod === 'string' ? normalizujKod(kod) : ''
  const podnet = maTvarKodu(norm) ? await najdiPodnetPodleHmac(admin, kodHmac(norm)) : null
  if (!podnet) {
    await Promise.all([
      zaznamenejPokus(admin, klic, 'kod_chyba', LIMITY.kodChyba),
      zaznamenejPokus(admin, KLIC_GLOBALNI, 'kod_chyba', LIMITY.kodChybaGlobalne),
    ])
  }
  return podnet
}

async function konverzace(admin: Admin, p: PodnetPisatele): Promise<Konverzace> {
  const { zpravy, ctenari } = await nactiKonverzaciPisatele(admin, p.id)
  return { zpravy, ctenari, stav: p.stav, navrhUzavrit: p.pisatelNavrhUzavrit }
}

// ─── Náhled čtenářů (krok 6 formuláře) ───────────────────────────────────────

export async function nahledCtenaru(
  vybrany: string | null,
  vylouceni: string[],
): Promise<Vysledek<{ jmena: string[] }>> {
  const admin = createSupabaseAdmin()
  const lide = await nactiLidi(admin)
  const platne = new Set(lide.vsichni.map((z) => z.id))
  if ((vybrany && !platne.has(vybrany)) || !Array.isArray(vylouceni) || vylouceni.some((id) => !platne.has(id))) {
    return { ok: false, chyba: 'Výběr se nepodařilo načíst. Obnov prosím stránku.' }
  }
  const v = vyberCtenare({ vybrany, vylouceni, ...lide })
  if (!v.ok) return { ok: false, chyba: chybaVyberu(v.chyba, lide.maxVyloucenych) }
  const jmeno = new Map(lide.vsichni.map((z) => [z.id, z.jmeno]))
  return { ok: true, jmena: v.ctenari.map((c) => jmeno.get(c.staffId) ?? '') }
}

function chybaVyberu(c: 'vybrany_vyloucen' | 'prilis_vyloucenych' | 'zadny_ctenar', max: number): string {
  if (c === 'vybrany_vyloucen') return 'Stejného člověka nejde vybrat a zároveň vyloučit.'
  if (c === 'prilis_vyloucenych') return `Vyloučit můžeš nejvýš ${max} lidi.`
  return 'S tímhle výběrem by zprávu nemohl číst nikdo. Uber prosím někoho z vyloučených.'
}

// ─── Nový podnět ─────────────────────────────────────────────────────────────

export interface NovyPodnet {
  typ: string
  trida: string
  text: string
  vybrany: string | null
  vylouceni: string[]
  turnstile: string | null
  /** Skryté pole proti botům — člověk ho nevyplní. */
  web: string
}

export async function odeslatPodnet(input: NovyPodnet): Promise<Vysledek<{ kod: string; ctenari: string[] }>> {
  if (!sifrovaniPripraveno() || !process.env.DUVERA_CODE_PEPPER) return { ok: false, chyba: MIMO_PROVOZ }
  if (input.web) return { ok: false, chyba: ZKUS_POZDEJI }

  const text = cistyText(input.text)
  if (!text) return { ok: false, chyba: `Napiš prosím zprávu (nejvýš ${MAX_TEXT} znaků).` }
  const typ = (TYPY as readonly string[]).includes(input.typ) ? input.typ : 'neuvedeno'
  const trida = typeof input.trida === 'string' ? input.trida.trim().slice(0, 40) : ''
  const vybrany = typeof input.vybrany === 'string' && UUID.test(input.vybrany) ? input.vybrany : null
  const vylouceniVstup = Array.isArray(input.vylouceni) ? input.vylouceni : []
  if (vylouceniVstup.some((id) => typeof id !== 'string' || !UUID.test(id))) {
    return { ok: false, chyba: 'Výběr se nepodařilo načíst. Obnov prosím stránku.' }
  }

  const ts = await turnstile(input.turnstile)
  if (ts === false) return { ok: false, chyba: 'Ověření, že nejsi robot, se nepovedlo. Zkus to prosím znovu.' }
  const limit = ts === 'prisne' ? LIMITY.novyPodnetBezTurnstile : LIMITY.novyPodnet

  const admin = createSupabaseAdmin()
  const klic = await klicZTohotoRequestu()
  if (await limitVycerpan(admin, klic, 'novy_podnet', limit)) return { ok: false, chyba: ZKUS_POZDEJI }

  const lide = await nactiLidi(admin)
  const platne = new Set(lide.vsichni.map((z) => z.id))
  if ((vybrany && !platne.has(vybrany)) || vylouceniVstup.some((id) => !platne.has(id))) {
    return { ok: false, chyba: 'Někdo z vybraných už ve škole nepracuje. Obnov prosím stránku.' }
  }
  const v = vyberCtenare({ vybrany, vylouceni: vylouceniVstup, ...lide })
  if (!v.ok) return { ok: false, chyba: chybaVyberu(v.chyba, lide.maxVyloucenych) }

  const ctenari = [
    ...v.ctenari.map((c) => ({ staff_id: c.staffId, role: c.role })),
    ...v.vylouceni.map((id) => ({ staff_id: id, role: 'vyloucen' })),
  ]
  const bodyEnc = zasifruj(text)

  for (let pokus = 0; pokus < 5; pokus++) {
    const kod = generujKod()
    const { data: id, error } = await admin.rpc('duvera_zaloz_podnet', {
      p_typ_pisatele: typ,
      p_trida_text: trida,
      p_code_hmac: kodHmac(kod),
      p_body_enc: bodyEnc,
      p_ctenari: ctenari,
    })
    if (error?.code === '23505') continue // kolize kódu → nový kód
    if (error || !id) {
      console.error('[duvera] založení podnětu selhalo:', error?.code ?? 'bez id')
      return { ok: false, chyba: ZKUS_POZDEJI }
    }
    await zaznamenejPokus(admin, klic, 'novy_podnet', limit)
    after(() => upozornitCtenare(id, 'novy_podnet'))
    const jmeno = new Map(lide.vsichni.map((z) => [z.id, z.jmeno]))
    return { ok: true, kod, ctenari: v.ctenari.map((c) => jmeno.get(c.staffId) ?? '') }
  }
  console.error('[duvera] 5 kolizí kódu za sebou')
  return { ok: false, chyba: ZKUS_POZDEJI }
}

// ─── Konverzace s kódem ──────────────────────────────────────────────────────

export async function otevritKonverzaci(
  kod: string,
  turnstileToken: string | null,
): Promise<Vysledek<{ konverzace: Konverzace }>> {
  if (!sifrovaniPripraveno() || !process.env.DUVERA_CODE_PEPPER) return { ok: false, chyba: MIMO_PROVOZ }
  if ((await turnstile(turnstileToken)) === false) {
    return { ok: false, chyba: 'Ověření, že nejsi robot, se nepovedlo. Zkus to prosím znovu.' }
  }
  const admin = createSupabaseAdmin()
  const podnet = await overKod(admin, kod)
  if (!podnet) return { ok: false, chyba: KOD_NEOVEREN }
  return { ok: true, konverzace: await konverzace(admin, podnet) }
}

export async function odeslatZpravu(kod: string, textVstup: string): Promise<Vysledek<{ konverzace: Konverzace }>> {
  if (!sifrovaniPripraveno() || !process.env.DUVERA_CODE_PEPPER) return { ok: false, chyba: MIMO_PROVOZ }
  const text = cistyText(textVstup)
  if (!text) return { ok: false, chyba: `Napiš prosím zprávu (nejvýš ${MAX_TEXT} znaků).` }

  const admin = createSupabaseAdmin()
  const podnet = await overKod(admin, kod)
  if (!podnet) return { ok: false, chyba: KOD_NEOVEREN }
  if (await limitVycerpan(admin, podnet.id, 'zprava', LIMITY.zpravaZaDen)) return { ok: false, chyba: ZKUS_POZDEJI }

  const ted = new Date().toISOString()
  const { error } = await admin
    .from('duvera_zprava')
    .insert({ podnet_id: podnet.id, autor: 'pisatel', body_enc: zasifruj(text), created_at: ted })
  if (error) {
    console.error('[duvera] uložení zprávy selhalo:', error.code)
    return { ok: false, chyba: ZKUS_POZDEJI }
  }
  await admin
    .from('duvera_podnet')
    .update({
      posledni_pisatel_at: ted,
      ...(podnet.stav === 'uzavreno' ? { stav: 'resi_se', uzavreno_at: null, smazat_po: null } : {}),
    })
    .eq('id', podnet.id)
  await zaznamenejPokus(admin, podnet.id, 'zprava', LIMITY.zpravaZaDen)
  after(() => upozornitCtenare(podnet.id, 'nova_zprava'))

  const stav = podnet.stav === 'uzavreno' ? 'resi_se' : podnet.stav
  return { ok: true, konverzace: await konverzace(admin, { ...podnet, stav }) }
}

export async function navrhnoutUzavreni(kod: string): Promise<Vysledek<{ konverzace: Konverzace }>> {
  if (!sifrovaniPripraveno() || !process.env.DUVERA_CODE_PEPPER) return { ok: false, chyba: MIMO_PROVOZ }
  const admin = createSupabaseAdmin()
  const podnet = await overKod(admin, kod)
  if (!podnet) return { ok: false, chyba: KOD_NEOVEREN }
  await admin
    .from('duvera_podnet')
    .update({ pisatel_navrh_uzavrit_at: new Date().toISOString() })
    .eq('id', podnet.id)
  return { ok: true, konverzace: await konverzace(admin, { ...podnet, pisatelNavrhUzavrit: true }) }
}

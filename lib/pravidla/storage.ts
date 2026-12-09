/**
 * lib/pravidla/storage.ts — privátní bucket „pravidla" (migrace 195, TRD §2.5).
 *
 *   originaly/<dokument_id>/<uuid>.pdf   originál, neměnný
 *   razitkovane/<verze_id>_<host>.pdf    cache razítkované kopie
 *
 * PDF nikdy neteče přes Vercel funkci (limit odpovědi 4,5 MB) — ven jdou jen
 * krátkodobé signed URL. Upload jde z prohlížeče přes signed upload URL
 * (limit server actions 1 MB).
 */

import 'server-only'
import { createHash, randomUUID } from 'node:crypto'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { formatKod, overovaciUrl } from '@/lib/overeni-kod'
import { formatVerze } from './cislovani'
import { razitkuj } from './razitko'

export const BUCKET = 'pravidla'
export const MAX_PDF_B = 20 * 1024 * 1024
export const SIGNED_TTL_S = 300

type Admin = ReturnType<typeof createSupabaseAdmin>

export function novaCestaOriginalu(dokumentId: string): string {
  return `originaly/${dokumentId}/${randomUUID()}.pdf`
}

export function jeCestaOriginalu(dokumentId: string, cesta: string): boolean {
  return new RegExp(`^originaly/${dokumentId}/[0-9a-f-]{36}\\.pdf$`).test(cesta)
}

export async function pripravUpload(admin: Admin, cesta: string): Promise<{ path: string; token: string }> {
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(cesta)
  if (error || !data) throw new Error(`Příprava nahrání selhala: ${error?.message ?? 'neznámá chyba'}`)
  return { path: data.path, token: data.token }
}

export async function stahni(admin: Admin, cesta: string): Promise<Uint8Array> {
  const { data, error } = await admin.storage.from(BUCKET).download(cesta)
  if (error || !data) throw new Error(`Soubor se nepodařilo načíst: ${error?.message ?? cesta}`)
  return new Uint8Array(await data.arrayBuffer())
}

export async function smaz(admin: Admin, cesty: (string | null | undefined)[]): Promise<void> {
  const platne = cesty.filter((c): c is string => !!c)
  if (platne.length) await admin.storage.from(BUCKET).remove(platne)
}

/** Krátkodobá signed URL; `stahnoutJako` = Content-Disposition: attachment. */
export async function signedUrl(admin: Admin, cesta: string, stahnoutJako?: string): Promise<string> {
  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(cesta, SIGNED_TTL_S, stahnoutJako ? { download: stahnoutJako } : undefined)
  if (error || !data) throw new Error(`Odkaz ke stažení se nepodařilo vytvořit: ${error?.message ?? cesta}`)
  return data.signedUrl
}

export type VerzeProRazitko = {
  id: string
  major: number
  minor: number
  platnost_od: string
  kod: string
  storage_path: string
  razitko_path: string | null
}

/**
 * Cesta k razítkované kopii verze; když v cache není, vygeneruje ji
 * (stáhne originál → QR box → upload) a zapíše razitko_path.
 */
/** Revize vzhledu razítka (2 = obsah zmenšen, box ve volném pruhu). */
const RAZITKO_REV = 2

export async function ensureRazitkovana(admin: Admin, verze: VerzeProRazitko, baseUrl: string): Promise<string> {
  // Cesta nese otisk hostu: kopie vyrobená z localhostu (dev nad stejnou DB)
  // se v produkci nepoužije, protože by QR vedl jinam.
  const hostHash = createHash('sha256').update(baseUrl).digest('hex').slice(0, 8)
  // RAZITKO_REV: zvýšit při změně vzhledu razítka → staré kopie se přegenerují.
  const cesta = `razitkovane/${verze.id}_${hostHash}_r${RAZITKO_REV}.pdf`
  if (verze.razitko_path === cesta) {
    const { data } = await admin.storage.from(BUCKET).exists(verze.razitko_path)
    if (data) return verze.razitko_path
  }
  const original = await stahni(admin, verze.storage_path)
  const pdf = await razitkuj(original, {
    verze: formatVerze(verze),
    platnostOd: verze.platnost_od,
    url: overovaciUrl(baseUrl, verze.kod),
    kodFormat: formatKod(verze.kod),
  })
  const { error } = await admin.storage
    .from(BUCKET)
    .upload(cesta, pdf, { contentType: 'application/pdf', upsert: true, cacheControl: '0' })
  if (error) throw new Error(`Uložení razítkované kopie selhalo: ${error.message}`)
  if (verze.razitko_path && verze.razitko_path !== cesta) await smaz(admin, [verze.razitko_path])
  await admin.from('pravidla_verze').update({ razitko_path: cesta }).eq('id', verze.id)
  return cesta
}

/** Bezpečný název souboru pro stažení. */
export function nazevSouboru(nazevDokumentu: string, verze: string): string {
  const slug =
    nazevDokumentu
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'dokument'
  return `${slug}_v${verze}.pdf`
}

/**
 * Veřejná adresa Nilssonu pro QR na razítku, odkazy v upozorněních a na webu.
 * Vždy školní doména (ne NEXT_PUBLIC_APP_URL = vercel.app) — dokument se tiskne
 * a QR musí vést na trvalou adresu, i když vznikl v preview nebo lokálně.
 */
export const VEREJNA_ADRESA = (process.env.PRAVIDLA_PUBLIC_URL || 'https://nilsson.zsvilekula.cz').replace(/\/$/, '')

/**
 * lib/pravidla/razitko.ts — vložení QR boxu do kopie PDF (PRD D10, TRD §5).
 *
 * Originál se nikdy nemění: vstupem jsou jeho bajty, výstupem nový soubor.
 * Razítkovaná kopie už není PDF/A (vědomě, PRD Q41).
 */

import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  concatTransformationMatrix,
  degrees,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  EncryptedPDFError,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import QRCode from 'qrcode'
import { BOX, bodBoxu, rozmisteniBoxu, zmenseniObsahu, type Zmenseni } from './razitko-layout'

const FONT_PATH = path.join(process.cwd(), 'lib/katalogovy-list/fonts/Geist-Regular.ttf')

export type BoxData = {
  verze: string // „2.1"
  platnostOd: string // YYYY-MM-DD
  url: string // plná ověřovací URL
  kodFormat: string // „ABCD-EFGH-JKLM"
}

export class NeplatnePdfError extends Error {}

function datumCz(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}. ${y}`
}

/**
 * Načte PDF a ověří, že ho lze zpracovat. Vrací počet stran.
 * Zaheslované / poškozené PDF → NeplatnePdfError se srozumitelnou zprávou.
 */
export async function overPdf(bytes: Uint8Array): Promise<{ pocetStran: number }> {
  const hlavicka = new TextDecoder().decode(bytes.slice(0, 1024))
  if (!hlavicka.includes('%PDF-')) throw new NeplatnePdfError('Soubor není PDF.')
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const pocetStran = doc.getPageCount()
    if (pocetStran < 1) throw new NeplatnePdfError('PDF nemá žádnou stranu.')
    return { pocetStran }
  } catch (e) {
    if (e instanceof NeplatnePdfError) throw e
    if (e instanceof EncryptedPDFError) throw new NeplatnePdfError('PDF je zabezpečené heslem nebo šifrované. Nahrajte nezabezpečenou verzi.')
    throw new NeplatnePdfError('PDF se nepodařilo načíst (může být poškozené). Zkuste ho znovu exportovat jako PDF/A.')
  }
}

/** Velikost písma tak, aby se text vešel do šířky (min. 4,5 pt). */
function velikostNaSirku(font: PDFFont, text: string, maxSirka: number, vychozi: number): number {
  let size = vychozi
  while (size > 4.5 && font.widthOfTextAtSize(text, size) > maxSirka) size -= 0.25
  return size
}

/**
 * Zmenší obsah strany (vč. obdélníků anotací — odkazy zůstanou na svém textu),
 * aby nahoře vznikl volný pruh pro QR box. Strana si drží rozměr.
 */
function uvolniPruh(page: PDFPage, z: Zmenseni) {
  // Pozor: page.scaleContent/translateContent nejdřív založí kreslicí stream
  // pdf-lib a obalí i ten — box by se zmenšil s obsahem. Proto obalíme jen
  // původní streamy vlastní maticí a kreslit se začne až potom.
  const ctx = page.doc.context
  page.node.normalize()
  page.node.wrapContentStreams(
    ctx.register(ctx.contentStream([pushGraphicsState(), concatTransformationMatrix(z.s, 0, 0, z.s, z.tx, z.ty)])),
    ctx.register(ctx.contentStream([popGraphicsState()])),
  )
  const annots = page.node.Annots()
  if (!annots) return
  for (let i = 0; i < annots.size(); i++) {
    const a = annots.lookupMaybe(i, PDFDict)
    const rect = a?.lookupMaybe(PDFName.of('Rect'), PDFArray)
    if (!a || !rect || rect.size() !== 4) continue
    const c = [0, 1, 2, 3].map((j) => rect.lookupMaybe(j, PDFNumber)?.asNumber())
    if (c.some((v) => v === undefined)) continue
    const [x1, y1, x2, y2] = c as number[]
    a.set(
      PDFName.of('Rect'),
      page.doc.context.obj([z.s * x1 + z.tx, z.s * y1 + z.ty, z.s * x2 + z.tx, z.s * y2 + z.ty]),
    )
  }
}

export async function razitkuj(original: Uint8Array, box: BoxData): Promise<Uint8Array> {
  const doc = await PDFDocument.load(original, { updateMetadata: false })
  doc.registerFontkit(fontkit)
  const font = await doc.embedFont(await readFile(FONT_PATH), { subset: true })
  const qrPng = await QRCode.toBuffer(box.url, { margin: 0, width: 240, errorCorrectionLevel: 'M' })
  const qr = await doc.embedPng(qrPng)

  const page = doc.getPage(0)
  uvolniPruh(page, zmenseniObsahu(page.getCropBox(), page.getRotation().angle))
  const r = rozmisteniBoxu(page.getCropBox(), page.getRotation().angle)
  const rotate = degrees(r.rotate)

  page.drawRectangle({
    ...bodBoxu(r, 0, 0),
    width: BOX.sirka,
    height: BOX.vyska,
    rotate,
    color: rgb(1, 1, 1),
    opacity: 0.95,
    borderColor: rgb(0.55, 0.55, 0.55),
    borderWidth: 0.6,
  })

  const qrVel = BOX.vyska - 12
  page.drawImage(qr, { ...bodBoxu(r, 6, 6), width: qrVel, height: qrVel, rotate })

  const textX = 6 + qrVel + 6
  const textSirka = BOX.sirka - textX - 5
  const host = box.url.replace(/^https?:\/\//, '').replace(/\/overeni\/.*$/, '')
  const radky: { text: string; size: number; barva: number }[] = [
    { text: `Verze ${box.verze} · platná od ${datumCz(box.platnostOd)}`, size: 7.5, barva: 0.1 },
    { text: 'Aktuálnost ověříte QR kódem nebo na', size: 6, barva: 0.35 },
    { text: `${host}/overeni`, size: 6.5, barva: 0.2 },
    { text: box.kodFormat, size: 7.5, barva: 0.1 },
  ]
  let y = BOX.vyska - 6 - 7
  for (const radek of radky) {
    const size = velikostNaSirku(font, radek.text, textSirka, radek.size)
    page.drawText(radek.text, {
      ...bodBoxu(r, textX, y),
      size,
      font,
      color: rgb(radek.barva, radek.barva, radek.barva),
      rotate,
    })
    y -= 11
  }

  return doc.save({ useObjectStreams: true })
}

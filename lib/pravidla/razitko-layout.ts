/**
 * lib/pravidla/razitko-layout.ts — geometrie QR boxu (TRD §5), čistá funkce.
 *
 * Box je vpravo nahoře na 1. straně TAK, JAK SE STRANA ZOBRAZUJE — tj. s ohledem
 * na /Rotate (po směru hodinových ručiček) a CropBox. pdf-lib kreslí v nativních
 * souřadnicích nerotované strany, prvky se proto kreslí s `rotate = rotace`
 * (proti směru), aby po zobrazení stály rovně.
 */

export const BOX = { sirka: 168, vyska: 56, okraj: 14 } as const

export type Ramec = { x: number; y: number; width: number; height: number }

export type Rozmisteni = {
  /** Nativní souřadnice levého dolního rohu boxu (v zobrazení). */
  x: number
  y: number
  /** Úhel pro pdf-lib `degrees()` (proti směru hodin). */
  rotate: 0 | 90 | 180 | 270
}

function normalizujRotaci(r: number): 0 | 90 | 180 | 270 {
  const n = (((Math.round(r / 90) * 90) % 360) + 360) % 360
  return n as 0 | 90 | 180 | 270
}

/** Převod bodu ze zobrazených souřadnic (počátek vlevo dole) na nativní. */
function zobrazeniNaNativni(crop: Ramec, rot: 0 | 90 | 180 | 270, dx: number, dy: number): [number, number] {
  const { x: x0, y: y0, width: W, height: H } = crop
  switch (rot) {
    case 0:
      return [x0 + dx, y0 + dy]
    case 90:
      return [x0 + W - dy, y0 + dx]
    case 180:
      return [x0 + W - dx, y0 + H - dy]
    case 270:
      return [x0 + dy, y0 + H - dx]
  }
}

export function rozmisteniBoxu(crop: Ramec, rotace: number): Rozmisteni {
  const rot = normalizujRotaci(rotace)
  const zobrazenaSirka = rot === 90 || rot === 270 ? crop.height : crop.width
  const zobrazenaVyska = rot === 90 || rot === 270 ? crop.width : crop.height
  const dx = zobrazenaSirka - BOX.okraj - BOX.sirka
  const dy = zobrazenaVyska - BOX.okraj - BOX.vyska
  const [x, y] = zobrazeniNaNativni(crop, rot, dx, dy)
  return { x, y, rotate: rot }
}

/** Nativní souřadnice bodu (lx, ly) zadaného v lokálních souřadnicích boxu. */
export function bodBoxu(r: Rozmisteni, lx: number, ly: number): { x: number; y: number } {
  switch (r.rotate) {
    case 0:
      return { x: r.x + lx, y: r.y + ly }
    case 90:
      return { x: r.x - ly, y: r.y + lx }
    case 180:
      return { x: r.x - lx, y: r.y - ly }
    case 270:
      return { x: r.x + ly, y: r.y - lx }
  }
}

/** Výška volného pruhu nahoře (v zobrazení), do kterého se vejde box s okraji. */
export const PRUH = BOX.vyska + 2 * BOX.okraj

export type Zmenseni = { s: number; tx: number; ty: number }

/**
 * Zmenšení obsahu strany tak, aby nahoře vznikl volný pruh pro box a box nic
 * nepřekrýval. Rovnoměrné měřítko kolem středu dolní hrany (v zobrazení):
 * strana zůstává stejně velká (A4), obsah se zmenší o pár procent.
 * Rovnoměrné měřítko kolem bodu je nezávislé na rotaci, stačí převést střed
 * dolní hrany do nativních souřadnic. Nativně: x' = s·x + tx, y' = s·y + ty.
 */
export function zmenseniObsahu(crop: Ramec, rotace: number): Zmenseni {
  const rot = normalizujRotaci(rotace)
  const zobrazenaSirka = rot === 90 || rot === 270 ? crop.height : crop.width
  const zobrazenaVyska = rot === 90 || rot === 270 ? crop.width : crop.height
  const s = (zobrazenaVyska - PRUH) / zobrazenaVyska
  const [px, py] = zobrazeniNaNativni(crop, rot, zobrazenaSirka / 2, 0)
  return { s, tx: px * (1 - s), ty: py * (1 - s) }
}

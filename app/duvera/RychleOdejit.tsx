'use client'

// „Rychle odejít" (PRD P7): jedním klikem (nebo 2× Esc) pryč na neutrální stránku.
// location.replace → tlačítko Zpět nevede zpátky do schránky. Stav formuláře
// zmizí s odchodem ze stránky (nic neukládáme do prohlížeče).

import { useEffect } from 'react'

// Neutrální cíl bez ověřování „nejsi robot" (Google občas ukáže stránku 429).
const KAM = 'https://www.seznam.cz/'

export function odejit() {
  window.location.replace(KAM)
}

export function RychleOdejit() {
  useEffect(() => {
    let posledni = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const ted = Date.now()
      if (ted - posledni < 800) odejit()
      posledni = ted
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <button
      type="button"
      onClick={odejit}
      title="Rychle odejít (nebo 2× Esc)"
      className="rounded-lg bg-(--portal-danger) px-3 py-1.5 text-sm font-semibold text-white"
    >
      Rychle odejít ✕
    </button>
  )
}

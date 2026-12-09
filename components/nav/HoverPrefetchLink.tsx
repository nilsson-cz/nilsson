'use client'

/**
 * components/nav/HoverPrefetchLink.tsx
 *
 * <Link>, který prefetchuje až při najetí myší (vzor z dokumentace Next.js,
 * „Linking and Navigating" → prefetch only on hover).
 *
 * Proč: výchozí <Link> prefetchuje každý odkaz, jakmile je ve viewportu.
 * V menu to znamenalo, že každé otevření stránky spustilo ~20 serverových
 * renderů navíc (desktop menu + mobilní lišta, každý render = proxy getUser
 * + layout s dotazy do DB) — největší položka Fluid Active CPU na Vercelu
 * (audit 2026-12-09). Stránky v IS jsou dynamické, takže plošný prefetch
 * navigaci skoro nezrychloval.
 *
 * Na dotykových zařízeních (bez hoveru) se neprefetchuje vůbec; prefetch
 * se spustí i při focusu z klávesnice.
 */

import Link from 'next/link'
import { useState, type ComponentProps } from 'react'

type Props = Omit<ComponentProps<typeof Link>, 'prefetch'>

export default function HoverPrefetchLink({ onMouseEnter, onFocus, ...props }: Props) {
  const [active, setActive] = useState(false)
  return (
    <Link
      {...props}
      prefetch={active ? null : false}
      onMouseEnter={(e) => { setActive(true); onMouseEnter?.(e) }}
      onFocus={(e) => { setActive(true); onFocus?.(e) }}
    />
  )
}

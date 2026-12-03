// lib/turnstile.ts
// Ověření tokenu Cloudflare Turnstile na serveru (siteverify).
// Widget už máme na /login (Supabase Auth ho ověřuje sám); veřejné formuláře
// mimo Supabase Auth (schránka důvěry) musí token ověřit samy.
//
// Env: TURNSTILE_SECRET_KEY (k existujícímu TURNSTILE_SITE_KEY).
// IP klienta Cloudflaru záměrně NEposíláme (parametr remoteip je volitelný).
//
// Výsledek rozlišuje „token neplatný" od „služba nedostupná": volající
// (schránka důvěry) při nedostupnosti podnět propustí s přísnějším limitem —
// dítě v nouzi nesmí narazit na technickou chybu (TRD §15).

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export type TurnstileVysledek =
  | { ok: true }
  | { ok: false; duvod: 'chybi_token' | 'neplatny' | 'nedostupny' | 'chybi_klic' }

export async function overTurnstile(
  token: string | null | undefined,
  opts: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<TurnstileVysledek> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return { ok: false, duvod: 'chybi_klic' }
  if (!token) return { ok: false, duvod: 'chybi_token' }

  const body = new URLSearchParams({ secret, response: token })
  try {
    const res = await (opts.fetchImpl ?? fetch)(SITEVERIFY, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(opts.timeoutMs ?? 5000),
      cache: 'no-store',
    })
    if (!res.ok) return { ok: false, duvod: 'nedostupny' }
    const data = (await res.json()) as { success?: boolean }
    return data.success === true ? { ok: true } : { ok: false, duvod: 'neplatny' }
  } catch {
    return { ok: false, duvod: 'nedostupny' }
  }
}

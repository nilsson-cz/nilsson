// lib/usage-monitor.ts
// Provozní monitoring infrastruktury (Fáze 1) — adaptéry služeb + čistá logika.
//
// Adaptéry (fetch) jsou defenzivní: jakákoli odchylka tvaru odpovědi / chyba sítě
// → vrátí metriku s ok=false místo výjimky, aby jeden rozbitý adaptér neshodil
// celý cron. Čisté funkce (evaluate*, buildAlertMessage) jsou bez side-efektů,
// testovatelné samostatně.
//
// Aktivní: Supabase, GitHub Actions, SMSbrána (kredit), Vercel (Fluid Provisioned
// Memory + invokace funkcí za klouzavých 30 dní). (Cloudflare vyřazen — doména běží na Forpsi
// DNS + Vercel edge, žádná CF zóna. Railway vyřazen — billing API vyžaduje
// account/workspace auth s vratkým nedokumentovaným schématem; nestálo to za to.)
// Resend = Fáze 2. Vercel Fluid Active CPU se cronem získat nedá (viz fetchVercel).

// ─── Typy ────────────────────────────────────────────────────────────────────

export type ServiceMetric = {
  service: string
  metric: string
  value: number | null
  unit: string | null
  /** Limit, který adaptér zná sám (např. GitHub included_minutes). Jinak null. */
  limitValue: number | null
  ok: boolean
  note?: string
}

export type ThresholdRow = {
  service: string
  metric: string
  label: string | null
  unit: string | null
  manual_limit: number | null
  warn_ratio: number
  crit_ratio: number
  enabled: boolean
}

export type Level = 'ok' | 'warn' | 'crit' | 'info' | 'error'

export type EvaluatedMetric = ServiceMetric & {
  /** Efektivní limit = limit z API, jinak ruční fallback z prahu. */
  effectiveLimit: number | null
  ratio: number | null
  level: Level
  label: string
}

// ─── Čistá logika: vyhodnocení prahů ─────────────────────────────────────────

/**
 * Metriky typu „minimum" (zbývající zásoba — čím méně, tím hůř), např. kredit
 * SMS brány. U nich je `manual_limit` spodní hranice: hodnota POD ní → 'crit'
 * (alert), jinak 'ok'. Poměry warn/crit se neuplatní, ratio se nepočítá.
 */
export const FLOOR_METRICS = new Set<string>(['smsbrana|credit_czk'])

export function isFloorMetric(service: string, metric: string): boolean {
  return FLOOR_METRICS.has(`${service}|${metric}`)
}

/**
 * Spojí naměřenou metriku s její konfigurací prahů a vypočte úroveň.
 *   - adaptér selhal (ok=false)                → 'error'
 *   - není limit (API ani ruční)               → 'info' (jen trend, nealertuje)
 *   - alerting vypnutý v prahu (enabled=false) → 'info'
 *   - ratio >= crit_ratio                      → 'crit'
 *   - ratio >= warn_ratio                      → 'warn'
 *   - jinak                                    → 'ok'
 *
 * Priorita limitu: limit z API vítězí, ruční `manual_limit` je jen fallback,
 * kde ho API nevrací (Supabase, GitHub) — viz PRD §4.
 */
export function evaluateMetric(m: ServiceMetric, t: ThresholdRow | undefined): EvaluatedMetric {
  const label = t?.label ?? `${m.service} · ${m.metric}`
  const unit = m.unit ?? t?.unit ?? null
  const base: EvaluatedMetric = {
    ...m,
    unit,
    effectiveLimit: null,
    ratio: null,
    level: 'ok',
    label,
  }

  if (!m.ok || m.value === null) {
    return { ...base, level: 'error' }
  }

  const effectiveLimit = m.limitValue ?? t?.manual_limit ?? null
  if (effectiveLimit === null || effectiveLimit <= 0) {
    return { ...base, effectiveLimit: null, ratio: null, level: 'info' }
  }

  if (isFloorMetric(m.service, m.metric)) {
    const level: Level = t?.enabled === false ? 'info' : m.value < effectiveLimit ? 'crit' : 'ok'
    return { ...base, effectiveLimit, ratio: null, level }
  }

  const ratio = m.value / effectiveLimit
  const alertingOn = t?.enabled !== false
  let level: Level = 'ok'
  if (alertingOn) {
    const warn = t?.warn_ratio ?? 0.8
    const crit = t?.crit_ratio ?? 0.95
    if (ratio >= crit) level = 'crit'
    else if (ratio >= warn) level = 'warn'
  } else {
    level = 'info'
  }

  return { ...base, effectiveLimit, ratio, level }
}

/** Vyhodnotí všechny metriky proti mapě prahů (klíč `service|metric`). */
export function evaluateAll(
  metrics: ServiceMetric[],
  thresholds: ThresholdRow[],
): EvaluatedMetric[] {
  const byKey = new Map(thresholds.map((t) => [`${t.service}|${t.metric}`, t]))
  return metrics.map((m) => evaluateMetric(m, byKey.get(`${m.service}|${m.metric}`)))
}

// ─── Čistá logika: sestavení Discord alertu ──────────────────────────────────

const SERVICE_LABEL: Record<string, string> = {
  supabase: 'Supabase',
  github: 'GitHub Actions',
  smsbrana: 'SMSbrána',
  vercel: 'Vercel',
}

function fmtPct(ratio: number): string {
  return `${Math.round(ratio * 100)} %`
}

function fmtNum(n: number): string {
  return new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 }).format(n)
}

/**
 * Sestaví jednu souhrnnou zprávu jen z metrik v úrovni warn/crit.
 * Vrací null, když není co hlásit (žádný alert se neposílá — low-noise).
 * Selhané adaptéry (error) hlásí zvlášť jako upozornění na slepé místo monitoringu.
 */
export function buildAlertMessage(evaluated: EvaluatedMetric[]): string | null {
  const crit = evaluated.filter((e) => e.level === 'crit')
  const warn = evaluated.filter((e) => e.level === 'warn')
  const errored = evaluated.filter((e) => e.level === 'error')

  if (crit.length === 0 && warn.length === 0 && errored.length === 0) return null

  const line = (e: EvaluatedMetric): string => {
    const svc = SERVICE_LABEL[e.service] ?? e.service
    const unit = e.unit ? ` ${e.unit}` : ''
    const val = e.value !== null ? fmtNum(e.value) : '?'
    if (isFloorMetric(e.service, e.metric) && e.effectiveLimit !== null) {
      const hint = e.service === 'smsbrana' ? ' — dobít, jinak přestanou chodit SMS jídelně' : ''
      return `**${svc}** — ${e.label}: ${val}${unit} (pod minimem ${fmtNum(e.effectiveLimit)}${unit})${hint}`
    }
    const lim = e.effectiveLimit !== null ? ` / ${fmtNum(e.effectiveLimit)}${unit}` : ''
    const pct = e.ratio !== null ? ` (${fmtPct(e.ratio)})` : ''
    return `**${svc}** — ${e.label}: ${val}${lim}${pct}`
  }

  const parts: string[] = ['📊 **Provoz služeb — upozornění**']

  if (crit.length > 0) {
    parts.push('', '🔴 **Kritické:**', ...crit.map((e) => `• ${line(e)}`))
  }
  if (warn.length > 0) {
    parts.push('', '🟠 **Zvýšené:**', ...warn.map((e) => `• ${line(e)}`))
  }
  if (errored.length > 0) {
    parts.push(
      '',
      '⚪ **Nedostupné (adaptér selhal — kvótu nevidíme):**',
      ...errored.map((e) => `• **${SERVICE_LABEL[e.service] ?? e.service}** — ${e.label}${e.note ? `: ${e.note}` : ''}`),
    )
  }

  return parts.join('\n')
}

// ─── Adaptéry služeb (fetch, defenzivní) ─────────────────────────────────────

const BYTES_PER_MB = 1024 * 1024

/** Bezpečně vrátí metriku selhání s poznámkou. */
function fail(service: string, metric: string, unit: string | null, note: string): ServiceMetric {
  return { service, metric, value: null, unit, limitValue: null, ok: false, note }
}

/**
 * GitHub Actions — Enhanced Billing Platform: usage report za aktuální měsíc.
 * Endpoint: GET /users/{user}/settings/billing/usage?year&month
 * (legacy /settings/billing/actions byl 2025 zrušen → 410 "endpoint has been moved").
 *
 * Env: GH_BILLING_TOKEN, GH_USER.
 * Token: **classic** PAT se scope `user`, vlastněný uživatelem GH_USER.
 *   Enhanced-billing endpoint NEPODPORUJE fine-grained PAT (→ 403).
 *
 * Hodnota = součet spotřebovaných Actions minut (product=actions, unitType=Minutes)
 * napříč SKU (Linux/Windows/macOS) i repozitáři. Pozn.: `quantity` jsou surové
 * minuty, ne násobené kvótové (Win 2×, macOS 10×) — u účtu s běhy jen na Linuxu
 * to sedí 1:1. Limit API nevrací → padá na ruční manual_limit z prahu (2000).
 */
export async function fetchGithub(env: NodeJS.ProcessEnv): Promise<ServiceMetric[]> {
  const token = env.GH_BILLING_TOKEN
  const user = env.GH_USER
  if (!token || !user) {
    return [fail('github', 'ci_minutes_month', 'minutes', 'chybí GH_BILLING_TOKEN / GH_USER')]
  }
  const now = new Date()
  const url = `https://api.github.com/users/${encodeURIComponent(user)}/settings/billing/usage`
    + `?year=${now.getUTCFullYear()}&month=${now.getUTCMonth() + 1}`
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
    if (!res.ok) {
      // GitHub vrací u chyb JSON s polem `message` (např. proč 403) — vytáhneme ho
      // do poznámky, ať je důvod vidět přímo v dlaždici, ne jen holý stavový kód.
      const body = await res.text().catch(() => '')
      let reason = ''
      try { reason = (JSON.parse(body) as { message?: string }).message ?? '' } catch { /* není JSON */ }
      const detail = reason ? `: ${reason.slice(0, 160)}` : ''
      return [fail('github', 'ci_minutes_month', 'minutes', `HTTP ${res.status}${detail}`)]
    }
    const json: any = await res.json()
    const items: any[] = Array.isArray(json?.usageItems) ? json.usageItems : []
    const minutes = items.reduce((acc, it) => {
      const isActions = String(it?.product ?? '').toLowerCase() === 'actions'
      const isMinutes = String(it?.unitType ?? '').toLowerCase() === 'minutes'
      return isActions && isMinutes ? acc + Number(it?.quantity ?? 0) : acc
    }, 0)
    if (!Number.isFinite(minutes)) {
      return [fail('github', 'ci_minutes_month', 'minutes', 'neočekávaný tvar odpovědi (usageItems)')]
    }
    return [{
      service: 'github',
      metric: 'ci_minutes_month',
      value: minutes,
      unit: 'minutes',
      limitValue: null, // enhanced billing nevrací included_minutes → fallback na manual_limit
      ok: true,
    }]
  } catch (e) {
    return [fail('github', 'ci_minutes_month', 'minutes', e instanceof Error ? e.message : 'fetch error')]
  }
}

/**
 * Supabase — velikost DB přes RPC usage_db_size() (migrace 067).
 * Bez Management API tokenu: cron používá service_role klient (predané `rpc`).
 * @param rpc  funkce volající usage_db_size → vrací bajty (nebo hodí výjimku)
 */
export async function fetchSupabase(rpc: () => Promise<number>): Promise<ServiceMetric[]> {
  try {
    const bytes = await rpc()
    if (!Number.isFinite(bytes)) {
      return [fail('supabase', 'db_size_mb', 'MB', 'RPC nevrátilo číslo')]
    }
    return [{ service: 'supabase', metric: 'db_size_mb', value: bytes / BYTES_PER_MB, unit: 'MB', limitValue: null, ok: true }]
  } catch (e) {
    return [fail('supabase', 'db_size_mb', 'MB', e instanceof Error ? e.message : 'RPC error')]
  }
}

/**
 * SMSbrána — zbývající předplacený kredit (Kč), metrika typu „minimum"
 * (viz FLOOR_METRICS). Když dojde, přestanou chodit ranní SMS jídelně.
 * @param getCredit  funkce vracející kredit v Kč (lib/sms.ts getSmsCredit), nebo hodí výjimku
 */
export async function fetchSmsbrana(getCredit: () => Promise<number>): Promise<ServiceMetric[]> {
  try {
    const credit = await getCredit()
    return [{ service: 'smsbrana', metric: 'credit_czk', value: credit, unit: 'Kč', limitValue: null, ok: true }]
  } catch (e) {
    return [fail('smsbrana', 'credit_czk', 'Kč', e instanceof Error ? e.message : 'credit_info error')]
  }
}

/**
 * Vercel (Hobby) — kvóty funkcí za klouzavých 30 dní (Hobby nemá fakturační
 * cyklus, limity se počítají za posledních 30 dní).
 * Endpoint: GET https://api.vercel.com/v2/usage?type=requests&from&to&teamId
 * (nedokumentovaný, ale stabilní — používá ho dashboard; vrací denní řádky).
 *
 *   - fluid_memory_gbh  = Σ function_execution_{successful,error,timeout}_gb_hours
 *                         (Fluid Provisioned Memory, Hobby 360 GB-h)
 *   - invocations_30d   = Σ function_invocation_{successful,error,timeout,throttle}_count
 *                         (Hobby 1 000 000)
 *
 * Fluid Active CPU (Hobby 4 h) tu NENÍ: na Hobby ho nevrací žádné API
 * (/v1/billing/charges → 404, /v2/observability/query → 402 Observability Plus)
 * a stránka Usage ho renderuje serverově jen pro přihlášený prohlížeč (API token
 * → 307 na login). Ověřeno 2026-12-08. Hlídat přes nativní notifikace Vercelu.
 *
 * GB-h vychází o pár % výš než v dashboardu (denní řádky se zarovnávají na
 * celé dny), invokace sedí. Limity API nevrací → manual_limit z prahu.
 *
 * Env: VERCEL_USAGE_TOKEN (access token s přístupem k týmu), VERCEL_USAGE_TEAM_ID.
 */
export async function fetchVercel(
  env: NodeJS.ProcessEnv,
  now: Date = new Date(),
): Promise<ServiceMetric[]> {
  const failAll = (note: string): ServiceMetric[] => [
    fail('vercel', 'fluid_memory_gbh', 'GB-h', note),
    fail('vercel', 'invocations_30d', 'invokací', note),
  ]
  const token = env.VERCEL_USAGE_TOKEN
  const teamId = env.VERCEL_USAGE_TEAM_ID
  if (!token || !teamId) return failAll('chybí VERCEL_USAGE_TOKEN / VERCEL_USAGE_TEAM_ID')

  const from = new Date(now.getTime() - 30 * 86400_000).toISOString()
  const url = 'https://api.vercel.com/v2/usage?type=requests'
    + `&teamId=${encodeURIComponent(teamId)}`
    + `&from=${encodeURIComponent(from)}&to=${encodeURIComponent(now.toISOString())}`
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      let reason = ''
      try { reason = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? '' } catch { /* není JSON */ }
      return failAll(`HTTP ${res.status}${reason ? `: ${reason.slice(0, 160)}` : ''}`)
    }
    const json = (await res.json()) as { data?: unknown }
    if (!Array.isArray(json?.data)) return failAll('neočekávaný tvar odpovědi (data)')
    return sumVercelUsage(json.data)
  } catch (e) {
    return failAll(e instanceof Error ? e.message : 'fetch error')
  }
}

/** Čistá část fetchVercel: sečte denní řádky /v2/usage do dvou metrik. */
export function sumVercelUsage(days: Record<string, unknown>[]): ServiceMetric[] {
  const sum = (keys: string[]) => days.reduce(
    (acc, d) => acc + keys.reduce((a, k) => a + (Number(d?.[k]) || 0), 0), 0)
  const gbh = sum([
    'function_execution_successful_gb_hours',
    'function_execution_error_gb_hours',
    'function_execution_timeout_gb_hours',
  ])
  const inv = sum([
    'function_invocation_successful_count',
    'function_invocation_error_count',
    'function_invocation_timeout_count',
    'function_invocation_throttle_count',
  ])
  return [
    { service: 'vercel', metric: 'fluid_memory_gbh', value: gbh, unit: 'GB-h', limitValue: null, ok: true },
    { service: 'vercel', metric: 'invocations_30d', value: inv, unit: 'invokací', limitValue: null, ok: true },
  ]
}

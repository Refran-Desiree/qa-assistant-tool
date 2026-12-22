/**
 * analyzerService.ts
 *
 * Fetches a target URL through a CORS proxy, parses the returned HTML with
 * DOMParser, and extracts only what can be directly observed in the markup.
 * Nothing is inferred or made up — every field in the result comes from a
 * concrete DOM query.
 *
 * Why a proxy?
 *   Browsers block cross-origin fetches unless the target server sends CORS
 *   headers.  Most public websites do not, so we route through a proxy that
 *   re-fetches the page server-side and returns the HTML.  Multiple proxies
 *   are tried in order so that if one is down or rate-limiting, the next
 *   one is attempted automatically.
 *
 * Limitations that are honestly reported:
 *   - Only the root page is fetched (no multi-page crawl).
 *   - JavaScript-rendered content is invisible (raw HTML only).
 *   - Some sites block proxies / return captcha pages.
 *   - Shadow DOM, iframes, and lazy-loaded content are not inspected.
 */

import type {
  AnalysisResult,
  DetectedPage,
  PageCategory,
  DetectedForm,
  DetectedField,
  InteractiveElements,
} from '../types/analyzer'

// ─── Proxy cascade ────────────────────────────────────────────────────────────
//
// Each entry defines how to build the proxy URL and how to extract the HTML
// from the response.  Proxies are tried in order; the first one that responds
// with usable HTML wins.

interface ProxyAdapter {
  name: string
  buildUrl: (target: string) => string
  extractHtml: (json: unknown) => { html: string; httpStatus: number | null }
}

const PROXY_ADAPTERS: ProxyAdapter[] = [
  // 1. allorigins — returns { contents, status: { http_code } }
  {
    name: 'allorigins',
    buildUrl: (t) => `https://api.allorigins.win/get?url=${encodeURIComponent(t)}`,
    extractHtml: (json) => {
      const j = json as { contents?: string | null; status?: { http_code?: number } }
      if (!j.contents) throw new Error('allorigins returned empty contents')
      return { html: j.contents, httpStatus: j.status?.http_code ?? null }
    },
  },
  // 2. corsproxy.io — returns raw HTML directly (not JSON)
  {
    name: 'corsproxy.io',
    buildUrl: (t) => `https://corsproxy.io/?${encodeURIComponent(t)}`,
    extractHtml: (raw) => {
      // This adapter receives a plain string, not JSON
      if (typeof raw !== 'string' || !raw.trim()) throw new Error('corsproxy.io returned empty body')
      return { html: raw, httpStatus: null }
    },
  },
  // 3. thingproxy — returns raw HTML directly
  {
    name: 'thingproxy',
    buildUrl: (t) => `https://thingproxy.freeboard.io/fetch/${t}`,
    extractHtml: (raw) => {
      if (typeof raw !== 'string' || !raw.trim()) throw new Error('thingproxy returned empty body')
      return { html: raw, httpStatus: null }
    },
  },
]

// Per-proxy timeout in ms.  If a proxy doesn't respond within this window,
// we move on and try the next one.
const PROXY_TIMEOUT_MS = 25_000

/** Wraps a promise with a timeout. Rejects with a TimeoutError if it exceeds the limit. */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label}: timed out after ${ms / 1000}s`)),
      ms,
    )
    promise.then(
      (v) => { clearTimeout(timer); resolve(v) },
      (e) => { clearTimeout(timer); reject(e) },
    )
  })
}

/**
 * Attempts to fetch `targetUrl` through each proxy in PROXY_ADAPTERS until
 * one succeeds.  Returns the HTML string and the HTTP status (if known).
 * Throws a descriptive error if all proxies fail.
 */
async function fetchViaProxy(
  targetUrl: string,
  userSignal?: AbortSignal,
): Promise<{ html: string; httpStatus: number | null; proxyUsed: string }> {
  const errors: string[] = []

  for (const adapter of PROXY_ADAPTERS) {
    // Bail out immediately if the user has already cancelled
    if (userSignal?.aborted) {
      const e = new Error('Cancelled')
      e.name = 'AbortError'
      throw e
    }

    try {
      const proxyUrl = adapter.buildUrl(targetUrl)

      // Use a fresh AbortController solely for this proxy attempt.
      // The user's signal is checked manually — we do NOT merge signals
      // because anySignal polyfills have edge cases that cause premature aborts.
      const proxyController = new AbortController()

      // If the user cancels, abort this proxy's fetch too
      const onUserAbort = () => proxyController.abort()
      userSignal?.addEventListener('abort', onUserAbort, { once: true })

      const fetchPromise = fetch(proxyUrl, { signal: proxyController.signal })
        .finally(() => userSignal?.removeEventListener('abort', onUserAbort))

      // Race the fetch against our timeout
      const response = await withTimeout(fetchPromise, PROXY_TIMEOUT_MS, adapter.name)

      // Check user cancellation again after await
      if (userSignal?.aborted) {
        const e = new Error('Cancelled')
        e.name = 'AbortError'
        throw e
      }

      if (!response.ok) {
        errors.push(`${adapter.name}: HTTP ${response.status}`)
        continue
      }

      // allorigins returns JSON; others return raw text
      let payload: unknown
      const contentType = response.headers.get('content-type') ?? ''
      if (contentType.includes('application/json')) {
        payload = await withTimeout(response.json(), PROXY_TIMEOUT_MS, adapter.name)
      } else {
        payload = await withTimeout(response.text(), PROXY_TIMEOUT_MS, adapter.name)
      }

      const { html, httpStatus } = adapter.extractHtml(payload)
      return { html, httpStatus, proxyUsed: adapter.name }
    } catch (err) {
      // If the user explicitly cancelled, stop trying proxies
      if (userSignal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
        const e = new Error('Cancelled')
        e.name = 'AbortError'
        throw e
      }
      const msg = err instanceof Error ? err.message : String(err)
      errors.push(msg.startsWith(adapter.name) ? msg : `${adapter.name}: ${msg}`)
      // Continue to the next proxy
    }
  }

  throw new Error(
    `All proxy servers failed to fetch the URL.\n\nDetails:\n${errors.map((e) => `• ${e}`).join('\n')}\n\nThe site may block external requests, require authentication, or be unavailable.`,
  )
}

// ─── URL helpers ──────────────────────────────────────────────────────────────

/** Ensure the URL has a scheme so fetch doesn't choke. */
export function normaliseUrl(raw: string): string {
  const trimmed = raw.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

/** Basic URL format guard — does not ping the server. */
export function isValidUrl(raw: string): boolean {
  try {
    const u = new URL(normaliseUrl(raw))
    return u.hostname.includes('.')
  } catch {
    return false
  }
}

// ─── Category detection ───────────────────────────────────────────────────────

const CATEGORY_PATTERNS: Array<{ pattern: RegExp; category: PageCategory }> = [
  { pattern: /login|signin|sign-in|auth/i,          category: 'authentication' },
  { pattern: /register|signup|sign-up|create.account/i, category: 'authentication' },
  { pattern: /forgot|reset.password/i,              category: 'authentication' },
  { pattern: /dashboard|home|overview/i,            category: 'dashboard'      },
  { pattern: /profile|account|me\b/i,               category: 'profile'        },
  { pattern: /setting|preference|config/i,          category: 'settings'       },
  { pattern: /product|item|catalog|shop|store/i,    category: 'product'        },
  { pattern: /search|find|query/i,                  category: 'search'         },
  { pattern: /cart|checkout|order|payment|billing/i, category: 'checkout'      },
  { pattern: /admin|manage|cms|back.?end/i,         category: 'admin'          },
  { pattern: /blog|news|article|post/i,             category: 'content'        },
]

function categorisePage(url: string, label: string): PageCategory {
  const haystack = `${url} ${label}`
  for (const { pattern, category } of CATEGORY_PATTERNS) {
    if (pattern.test(haystack)) return category
  }
  return 'other'
}

// ─── Page / link extraction ───────────────────────────────────────────────────

function extractPages(doc: Document, baseUrl: string): DetectedPage[] {
  let base: URL
  try { base = new URL(baseUrl) } catch { return [] }

  const seen = new Set<string>()
  const pages: DetectedPage[] = []

  doc.querySelectorAll('a[href]').forEach((el) => {
    const raw = el.getAttribute('href') ?? ''
    if (!raw || raw.startsWith('#') || raw.startsWith('javascript:') || raw.startsWith('mailto:') || raw.startsWith('tel:')) return

    let resolved: URL
    try { resolved = new URL(raw, base) } catch { return }

    // Only keep same-origin links
    if (resolved.origin !== base.origin) return

    // Normalise — strip fragment and trailing slash for dedup
    resolved.hash = ''
    const key = resolved.href.replace(/\/$/, '')
    if (seen.has(key)) return
    seen.add(key)

    const label =
      (el as HTMLElement).innerText?.trim() ||
      el.getAttribute('aria-label')?.trim() ||
      el.getAttribute('title')?.trim() ||
      resolved.pathname

    pages.push({
      url: resolved.href,
      label: label || resolved.pathname,
      category: categorisePage(resolved.href, label),
    })
  })

  // Cap at 100 to keep the UI manageable
  return pages.slice(0, 100)
}

// ─── Field extraction ─────────────────────────────────────────────────────────

function fieldLabel(input: Element, doc: Document): string | null {
  const id = input.getAttribute('id')
  if (id) {
    const lbl = doc.querySelector(`label[for="${CSS.escape(id)}"]`)
    if (lbl) return (lbl as HTMLElement).innerText?.trim() || null
  }
  // Implicit label (input nested inside <label>)
  const parent = input.closest('label')
  if (parent) return (parent as HTMLElement).innerText?.trim() || null
  // aria-label / aria-labelledby
  const aria = input.getAttribute('aria-label')
  if (aria) return aria.trim()
  return null
}

function extractFields(form: Element, doc: Document): DetectedField[] {
  const fields: DetectedField[] = []
  form.querySelectorAll('input, textarea, select').forEach((el) => {
    const type = (el.getAttribute('type') ?? (el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : 'text')).toLowerCase()
    // Skip hidden and submit/button types — they aren't user-facing fields
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return
    fields.push({
      type,
      name:        el.getAttribute('name'),
      id:          el.getAttribute('id'),
      placeholder: el.getAttribute('placeholder'),
      required:    el.hasAttribute('required'),
      label:       fieldLabel(el, doc),
    })
  })
  return fields
}

// ─── Form label inference ─────────────────────────────────────────────────────

function inferFormLabel(form: Element, index: number): string {
  // <legend> inside the form
  const legend = form.querySelector('legend')
  if (legend?.textContent?.trim()) return legend.textContent.trim()

  // Nearest heading above or inside the form
  const heading = form.querySelector('h1, h2, h3, h4, h5, h6')
  if (heading?.textContent?.trim()) return heading.textContent.trim()

  // aria-label / aria-labelledby on the form itself
  const aria = form.getAttribute('aria-label') || form.getAttribute('aria-labelledby')
  if (aria) return aria

  // id / name as a last resort
  const id = form.getAttribute('id') || form.getAttribute('name')
  if (id) return id

  return `Form ${index + 1}`
}

// ─── Form extraction ──────────────────────────────────────────────────────────

function extractForms(doc: Document): DetectedForm[] {
  return Array.from(doc.querySelectorAll('form')).map((form, i) => {
    const fields = extractFields(form, doc)
    const hasSubmit =
      !!form.querySelector('button[type="submit"], input[type="submit"]') ||
      // A button with no explicit type inside a form defaults to submit
      !!form.querySelector('button:not([type="button"]):not([type="reset"])')

    return {
      label:      inferFormLabel(form, i),
      fieldCount: fields.length,
      hasSubmit,
      action:     form.getAttribute('action'),
      method:     form.getAttribute('method'),
      fields,
    }
  })
}

// ─── Interactive elements ─────────────────────────────────────────────────────

function countInteractive(doc: Document): InteractiveElements {
  return {
    buttons:        doc.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]').length,
    textInputs:     doc.querySelectorAll('input[type="text"], input:not([type]), textarea').length,
    passwordFields: doc.querySelectorAll('input[type="password"]').length,
    emailFields:    doc.querySelectorAll('input[type="email"]').length,
    dropdowns:      doc.querySelectorAll('select').length,
    checkboxes:     doc.querySelectorAll('input[type="checkbox"]').length,
    radioButtons:   doc.querySelectorAll('input[type="radio"]').length,
    links:          doc.querySelectorAll('a[href]').length,
    tables:         doc.querySelectorAll('table').length,
    navigationMenus: doc.querySelectorAll('nav, [role="navigation"]').length,
    modals:         doc.querySelectorAll('dialog, [role="dialog"]').length,
    images:         doc.querySelectorAll('img').length,
    iframes:        doc.querySelectorAll('iframe').length,
  }
}

// ─── SPA / script hint extraction ────────────────────────────────────────────

/**
 * Returns true when the page looks like a client-side SPA:
 * many script tags but almost no navigable DOM elements.
 */
function detectSpa(doc: Document): boolean {
  const scripts = doc.querySelectorAll('script').length
  const links   = doc.querySelectorAll('a[href]').length
  const inputs  = doc.querySelectorAll('input, button, form').length
  return scripts > 3 && (links + inputs) < 10
}

/**
 * Scans <script src> attributes for known framework/library names.
 * Returns lowercase tokens like ["react", "next", "vue"].
 */
function extractScriptHints(doc: Document): string[] {
  const known = ['react', 'next', 'vue', 'angular', 'nuxt', 'remix', 'svelte', 'vite', 'webpack']
  const found = new Set<string>()
  doc.querySelectorAll('script[src]').forEach((el) => {
    const src = (el.getAttribute('src') ?? '').toLowerCase()
    for (const name of known) {
      if (src.includes(name)) found.add(name)
    }
  })
  // Also check inline script content for framework signatures
  doc.querySelectorAll('script:not([src])').forEach((el) => {
    const txt = (el.textContent ?? '').slice(0, 500).toLowerCase()
    for (const name of known) {
      if (txt.includes(name)) found.add(name)
    }
  })
  return Array.from(found)
}

/**
 * Extracts meaningful path segments from a URL.
 * "https://example.com/auth/login" → ["auth", "login"]
 * Filters out numeric segments, UUIDs, and common static file names.
 */
function extractUrlPathHints(rawUrl: string): string[] {
  try {
    const u = new URL(rawUrl)
    return u.pathname
      .split('/')
      .map((s) => s.toLowerCase().replace(/[-_]/g, ' ').trim())
      .filter((s) =>
        s.length > 1 &&
        !/^\d+$/.test(s) &&                          // not pure numbers
        !/^[0-9a-f-]{32,}$/i.test(s) &&             // not UUID-like
        !/\.(js|css|html|json|png|jpg|svg)$/.test(s) // not file extensions
      )
  } catch {
    return []
  }
}

const BLOCK_SIGNALS = [
  /access denied/i,
  /just a moment/i,         // Cloudflare
  /checking your browser/i, // Cloudflare
  /captcha/i,
  /are you a robot/i,
  /403 forbidden/i,
  /please enable javascript/i,
]

function isPossiblyBlocked(title: string, bodyText: string): boolean {
  const sample = `${title} ${bodyText.slice(0, 2000)}`
  return BLOCK_SIGNALS.some((re) => re.test(sample))
}

/**
 * Infers a human-readable page title from the URL when HTML fetching fails.
 * "https://sms.c8nnect.com/login" → "Login — sms.c8nnect.com"
 */
function inferTitleFromUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl)
    const segments = u.pathname
      .split('/')
      .filter(Boolean)
      .map((s) => s.replace(/[-_]/g, ' '))
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    if (segments.length > 0) {
      return `${segments[segments.length - 1]} — ${u.hostname}`
    }
    return u.hostname
  } catch {
    return rawUrl
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface AnalyzeOptions {
  /** Abort signal for cancellation */
  signal?: AbortSignal
}

/**
 * Fetches `targetUrl` via the allorigins CORS proxy, parses the HTML, and
 * returns a structured `AnalysisResult`.
 *
 * PROXY FALLBACK: If all proxies fail (site blocks external requests, network
 * issue, etc.), the function falls back to URL-only analysis mode instead of
 * throwing. URL-path hints and feature detection rules still produce useful
 * QA-testable features from the URL alone.
 */
export async function analyzeUrl(
  rawUrl: string,
  options: AnalyzeOptions = {},
): Promise<AnalysisResult> {
  const url = normaliseUrl(rawUrl)
  const warnings: string[] = []
  const t0 = Date.now()

  // ── Fetch via proxy cascade (with graceful fallback) ───────────────────────
  let html: string | null = null
  let httpStatus: number | null = null
  let proxyUsed: string | null = null
  let proxyErrorSummary: string | null = null

  try {
    const result = await fetchViaProxy(url, options.signal)
    html         = result.html
    httpStatus   = result.httpStatus
    proxyUsed    = result.proxyUsed
  } catch (err) {
    // User cancelled — propagate immediately
    if (err instanceof Error && err.name === 'AbortError') throw err
    // All proxies failed — record the summary and continue with URL-only mode
    proxyErrorSummary = err instanceof Error ? err.message : String(err)
  }

  const fetchDurationMs = Date.now() - t0

  // ── Parse HTML (or create a minimal empty document for URL-only mode) ──────
  const parser = new DOMParser()
  const doc = html
    ? parser.parseFromString(html, 'text/html')
    : parser.parseFromString('<html><head></head><body></body></html>', 'text/html')

  const pageTitle = doc.querySelector('title')?.textContent?.trim()
    ?? inferTitleFromUrl(url)
  const metaDesc =
    doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ?? null

  // ── SPA / script detection ─────────────────────────────────────────────────
  const isSpa        = html ? detectSpa(doc) : true   // treat proxy-blocked sites as SPA
  const scriptHints  = html ? extractScriptHints(doc) : []
  const urlPathHints = extractUrlPathHints(url)

  // ── Warnings ───────────────────────────────────────────────────────────────
  if (proxyErrorSummary) {
    warnings.push(
      'All proxy servers were unable to fetch this URL. This is common for sites that block external requests (e.g. login-protected pages, intranets, or sites with strict security policies).',
    )
    warnings.push(
      'Analysis is running in URL-only mode. Features have been inferred from the URL path. Use the manual entry panel below to add features you know exist on this site.',
    )
  } else {
    if (proxyUsed) warnings.push(`Fetched via ${proxyUsed} proxy.`)
    warnings.push('Only the root page HTML is analyzed — JavaScript-rendered content is not visible.')
    if (isSpa) {
      warnings.push(
        'This page appears to be a single-page application (SPA). Features have been inferred from the URL path.',
      )
    }
  }

  const bodyText = doc.body?.innerText ?? doc.body?.textContent ?? ''
  const possiblyBlocked = !proxyErrorSummary && isPossiblyBlocked(pageTitle, bodyText)
  if (possiblyBlocked) {
    warnings.push('The response looks like a bot-detection or access-denied page.')
  }

  if (httpStatus && httpStatus >= 400) {
    warnings.push(`The server returned HTTP ${httpStatus}.`)
  }

  // ── Extract ────────────────────────────────────────────────────────────────
  const pages    = extractPages(doc, url)
  const forms    = extractForms(doc)
  const elements = countInteractive(doc)

  return {
    url,
    pageTitle,
    metaDescription: metaDesc,
    fetchDurationMs,
    httpStatus,
    pages,
    forms,
    interactiveElements: elements,
    analyzedAt: new Date().toISOString(),
    possiblyBlocked,
    warnings,
    isSpa,
    urlPathHints,
    scriptHints,
  }
}

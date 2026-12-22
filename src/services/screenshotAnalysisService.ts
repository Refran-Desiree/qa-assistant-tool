/**
 * screenshotAnalysisService.ts
 *
 * Client-side screenshot analysis using the browser's Canvas API.
 *
 * Approach:
 *  1. Draw the image onto an offscreen <canvas>.
 *  2. Sample the pixel data to derive structural features:
 *     - Brightness / contrast distribution → detects whether the image
 *       looks like a dark or light UI theme.
 *     - Horizontal and vertical edge density → detects buttons (rounded
 *       high-contrast regions), input fields (long thin regions), tables
 *       (grid of thin horizontal lines), navigation bars (top strip of
 *       consistent colour), etc.
 *     - Colour region analysis → separates large uniform-colour blocks
 *       (cards, panels, modals, hero sections).
 *
 * What this can and cannot do
 * ──────────────────────────
 *  CAN detect  : structural layout patterns consistent with common UI elements
 *  CANNOT detect: text content, labels, form field types, link destinations,
 *                 or any functionality that requires rendering / JS execution.
 *
 * Every finding is hedged with a confidence level and a clear note that
 * it must be verified manually.
 */

export type UIElementType =
  | 'navigation-bar'
  | 'form'
  | 'input-field'
  | 'button'
  | 'table'
  | 'card'
  | 'modal'
  | 'image-region'
  | 'sidebar'
  | 'footer'
  | 'header'

export type ElementConfidence = 'likely' | 'possible'

export interface DetectedUIElement {
  type:        UIElementType
  label:       string
  confidence:  ElementConfidence
  /** One-line description of what was detected */
  description: string
  /** Testing areas this element suggests */
  testingAreas: string[]
}

export interface ScreenshotAnalysisResult {
  /** Width of the analysed image in pixels */
  imageWidth:  number
  imageHeight: number
  /** Detected UI elements */
  elements:    DetectedUIElement[]
  /** High-level layout observations */
  layoutNotes: string[]
  /** Mandatory disclaimer presented to the tester */
  disclaimer:  string
  /** Broad QA testing areas inferred from the screenshot */
  suggestedTestingAreas: string[]
}

// ─── Pixel helpers ────────────────────────────────────────────────────────────

interface Rgb { r: number; g: number; b: number }

function brightness({ r, g, b }: Rgb): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/** Sample the image data at a grid of points, returning an array of Rgb. */
function sampleGrid(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  cols: number,
  rows: number,
): Rgb[] {
  const samples: Rgb[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = Math.floor((col / cols) * w)
      const y = Math.floor((row / rows) * h)
      const idx = (y * w + x) * 4
      samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] })
    }
  }
  return samples
}

/** Calculate mean and standard deviation of brightness across samples. */
function brightnessStats(samples: Rgb[]): { mean: number; std: number } {
  const vals = samples.map(brightness)
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length
  const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length
  return { mean, std: Math.sqrt(variance) }
}

/**
 * Scan a horizontal strip for brightness variance.
 * High variance in a narrow strip = likely interactive row (buttons, nav items).
 * Low variance across the full strip = likely solid background or divider.
 */
function stripVariance(
  data: Uint8ClampedArray,
  w: number,
  yStart: number,
  yEnd: number,
  sampleStep = 4,
): number {
  const vals: number[] = []
  for (let y = yStart; y < yEnd; y += sampleStep) {
    for (let x = 0; x < w; x += sampleStep) {
      const idx = (y * w + x) * 4
      vals.push(brightness({ r: data[idx], g: data[idx + 1], b: data[idx + 2] }))
    }
  }
  if (vals.length === 0) return 0
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length
  return vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length
}

/**
 * Count vertical edge transitions across a horizontal scan line.
 * Many transitions = row with lots of distinct elements (buttons, inputs).
 */
function countHorizEdges(
  data: Uint8ClampedArray,
  w: number,
  y: number,
  threshold = 0.12,
): number {
  let edges = 0
  let prevB = brightness({ r: data[y * w * 4], g: data[y * w * 4 + 1], b: data[y * w * 4 + 2] })
  for (let x = 1; x < w; x += 2) {
    const idx = (y * w + x) * 4
    const b = brightness({ r: data[idx], g: data[idx + 1], b: data[idx + 2] })
    if (Math.abs(b - prevB) > threshold) edges++
    prevB = b
  }
  return edges
}

/**
 * Count horizontal edge transitions along a vertical scan line.
 * Many transitions = column with many rows (likely a table or list).
 */
function countVertEdges(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  threshold = 0.08,
): number {
  let edges = 0
  let prevB = brightness({ r: data[x * 4], g: data[x * 4 + 1], b: data[x * 4 + 2] })
  for (let y = 1; y < h; y += 2) {
    const idx = (y * w + x) * 4
    const b = brightness({ r: data[idx], g: data[idx + 1], b: data[idx + 2] })
    if (Math.abs(b - prevB) > threshold) edges++
    prevB = b
  }
  return edges
}

// ─── Analysis rules ───────────────────────────────────────────────────────────

interface ImageContext {
  data:      Uint8ClampedArray
  w:         number
  h:         number
  topStrip:  { mean: number; std: number }
  midStats:  { mean: number; std: number }
  botStrip:  { mean: number; std: number }
  leftStrip: { mean: number; std: number }
  overallBrightness: { mean: number; std: number }
  topEdges:  number   // edge count at y = h * 0.08
  midEdges:  number   // edge count at y = h * 0.5
  botEdges:  number   // edge count at y = h * 0.85
  vertEdgesLeft:   number
  vertEdgesMid:    number
  vertEdgesRight:  number
  midVariance:     number
  topVariance:     number
  botVariance:     number
}

function buildContext(data: Uint8ClampedArray, w: number, h: number): ImageContext {
  const topY = Math.floor(h * 0.12)
  const botY = Math.floor(h * 0.88)
  const topSamples = sampleGrid(data, w, topY, 24, 4)
  const midSamples = sampleGrid(data, w, h, 24, 10)
  const botSamples = sampleGrid(data, w, h - botY, 24, 4)
  const leftSamples = sampleGrid(data, Math.floor(w * 0.18), h, 4, 20)

  return {
    data, w, h,
    topStrip:  brightnessStats(topSamples),
    midStats:  brightnessStats(midSamples),
    botStrip:  brightnessStats(botSamples),
    leftStrip: brightnessStats(leftSamples),
    overallBrightness: brightnessStats(sampleGrid(data, w, h, 30, 20)),
    topEdges:  countHorizEdges(data, w, Math.floor(h * 0.08)),
    midEdges:  countHorizEdges(data, w, Math.floor(h * 0.50)),
    botEdges:  countHorizEdges(data, w, Math.floor(h * 0.85)),
    vertEdgesLeft:  countVertEdges(data, w, h, Math.floor(w * 0.08)),
    vertEdgesMid:   countVertEdges(data, w, h, Math.floor(w * 0.50)),
    vertEdgesRight: countVertEdges(data, w, h, Math.floor(w * 0.92)),
    midVariance:    stripVariance(data, w, Math.floor(h * 0.30), Math.floor(h * 0.70)),
    topVariance:    stripVariance(data, w, 0, Math.floor(h * 0.10)),
    botVariance:    stripVariance(data, w, Math.floor(h * 0.90), h),
  }
}

function detectNavBar(ctx: ImageContext): DetectedUIElement | null {
  // Top strip: low brightness variance (solid dark or light bar) + some horizontal edges
  const isTopBar = ctx.topStrip.std < 0.12 && ctx.topEdges > 8
  if (!isTopBar) return null
  return {
    type:       'navigation-bar',
    label:      'Navigation Bar',
    confidence: 'likely',
    description: 'A horizontally consistent strip at the top of the screen with multiple distinct regions, consistent with a navigation bar.',
    testingAreas: [
      'Verify all navigation links are functional and navigate to the correct pages',
      'Verify the active/current page is visually highlighted',
      'Test navigation menu on mobile viewport (hamburger menu)',
      'Test keyboard accessibility of navigation items',
      'Verify navigation is consistent across all pages',
    ],
  }
}

function detectSidebar(ctx: ImageContext): DetectedUIElement | null {
  // Left strip: clearly different brightness from the main content + high vertical edge count
  const leftMeanDiff = Math.abs(ctx.leftStrip.mean - ctx.midStats.mean)
  if (leftMeanDiff < 0.15 && ctx.vertEdgesLeft < 15) return null
  return {
    type:       'sidebar',
    label:      'Sidebar / Side Navigation',
    confidence: 'possible',
    description: 'The left region of the image has distinct colouring from the main content area, which may indicate a sidebar or side navigation panel.',
    testingAreas: [
      'Verify sidebar navigation links work correctly',
      'Test sidebar collapse / expand behaviour (if applicable)',
      'Verify sidebar state is preserved across page navigation',
      'Test sidebar accessibility with keyboard and screen reader',
    ],
  }
}

function detectTable(ctx: ImageContext): DetectedUIElement | null {
  // High vertical edge count across the full middle area suggests grid / table rows
  if (ctx.vertEdgesMid < 20 && ctx.midEdges < 25) return null
  if (ctx.midVariance < 0.008) return null // uniform middle = no grid
  return {
    type:       'table',
    label:      'Data Table or Grid',
    confidence: 'possible',
    description: 'The middle region shows a pattern of horizontal and vertical divisions consistent with a data table or list grid.',
    testingAreas: [
      'Verify the table renders correct data with all expected columns',
      'Test column sorting (ascending and descending)',
      'Test empty state when there are no records',
      'Verify table is scrollable when content exceeds the visible area',
      'Test table pagination if present',
    ],
  }
}

function detectForm(ctx: ImageContext): DetectedUIElement | null {
  // Multiple horizontal edge clusters in the middle area with medium variance = input fields
  const multipleRows = ctx.midEdges > 12 && ctx.midVariance > 0.01
  if (!multipleRows) return null
  return {
    type:       'form',
    label:      'Form',
    confidence: 'possible',
    description: 'The middle region contains multiple distinct horizontal regions with consistent spacing, which may indicate a form with input fields.',
    testingAreas: [
      'Verify form submits successfully with all valid data',
      'Verify required field validation prevents submission of empty fields',
      'Verify appropriate error messages appear for invalid inputs',
      'Test form with boundary values (very long inputs, empty strings)',
      'Test form submission with special characters in text fields',
    ],
  }
}

function detectButton(ctx: ImageContext): DetectedUIElement | null {
  // Small, high-contrast regions anywhere — look for edge clusters that are narrow horizontally
  const hasButtonLikeRow = ctx.topEdges > 14 || ctx.midEdges > 14
  if (!hasButtonLikeRow) return null
  return {
    type:       'button',
    label:      'Buttons / Actions',
    confidence: 'likely',
    description: 'Multiple distinct high-contrast regions across the image are consistent with interactive buttons or action controls.',
    testingAreas: [
      'Verify all visible buttons are functional',
      'Test button states: enabled, disabled, hover, loading',
      'Verify buttons trigger the correct action',
      'Test keyboard activation of buttons (Enter / Space)',
      'Verify button labels are descriptive and accessible',
    ],
  }
}

function detectCard(ctx: ImageContext): DetectedUIElement | null {
  // Medium variance in the main content area with distinct box-like regions
  if (ctx.midVariance < 0.015 || ctx.midVariance > 0.08) return null
  if (ctx.vertEdgesRight < 8 && ctx.vertEdgesMid < 8) return null
  return {
    type:       'card',
    label:      'Cards / Panels',
    confidence: 'possible',
    description: 'The main content area shows boxed rectangular regions which may indicate cards, panels, or tile-based layouts.',
    testingAreas: [
      'Verify each card displays correct content',
      'Test card interactive behaviour (click, expand, navigate)',
      'Verify card layout is responsive on different screen sizes',
      'Test empty / loading states for cards',
    ],
  }
}

function detectModal(ctx: ImageContext): DetectedUIElement | null {
  // Centre of image is much brighter or more variable than edges = overlay/modal
  const edgeSamples = [ctx.topStrip, ctx.botStrip, ctx.leftStrip]
  const edgeMean = edgeSamples.reduce((s, e) => s + e.mean, 0) / edgeSamples.length
  const centreMidDiff = Math.abs(ctx.midStats.mean - edgeMean)
  if (centreMidDiff < 0.18 || ctx.overallBrightness.std < 0.08) return null
  return {
    type:       'modal',
    label:      'Modal / Dialog',
    confidence: 'possible',
    description: 'A high-brightness central region surrounded by a darker or contrasting border is consistent with an overlay modal or dialog box.',
    testingAreas: [
      'Verify modal opens and closes correctly via the trigger',
      'Test closing modal by clicking outside (if supported)',
      'Test closing modal with the Escape key',
      'Verify focus is trapped within the modal when open',
      'Verify focus returns to the trigger element when modal closes',
    ],
  }
}

function detectFooter(ctx: ImageContext): DetectedUIElement | null {
  const isFooterBar = ctx.botStrip.std < 0.10 && Math.abs(ctx.botStrip.mean - ctx.midStats.mean) > 0.10
  if (!isFooterBar) return null
  return {
    type:       'footer',
    label:      'Footer',
    confidence: 'likely',
    description: 'The bottom strip has a distinct, consistent appearance different from the main content, which is characteristic of a page footer.',
    testingAreas: [
      'Verify all footer links are functional',
      'Verify footer content is consistent across pages',
      'Test footer visibility on mobile and desktop viewports',
    ],
  }
}

function detectHeader(ctx: ImageContext): DetectedUIElement | null {
  // Top strip is a uniform and clearly different section from the body
  const bigTopContrast = Math.abs(ctx.topStrip.mean - ctx.midStats.mean) > 0.18
  const isUniform = ctx.topStrip.std < 0.09
  if (!bigTopContrast || !isUniform) return null
  return {
    type:       'header',
    label:      'Page Header',
    confidence: 'likely',
    description: 'The top section is a clearly distinct, uniform-colour area larger than a typical navigation bar, consistent with a hero banner or page header.',
    testingAreas: [
      'Verify header displays the correct page title / branding',
      'Test header responsiveness on narrow viewports',
      'Verify any header CTAs (call-to-action buttons) function correctly',
    ],
  }
}

function detectImageRegion(ctx: ImageContext): DetectedUIElement | null {
  // High brightness variation in a specific zone suggests a large image/media element
  if (ctx.overallBrightness.std < 0.12) return null
  return {
    type:       'image-region',
    label:      'Image / Media Area',
    confidence: 'possible',
    description: 'The screenshot contains significant visual variation consistent with one or more image or media elements.',
    testingAreas: [
      'Verify images load correctly and are not broken',
      'Verify images have descriptive alt text for accessibility',
      'Test images on slow network connections (check loading states)',
      'Verify responsive image scaling on different viewport sizes',
    ],
  }
}

// ─── Rule registry ────────────────────────────────────────────────────────────

type AnalysisRule = (ctx: ImageContext) => DetectedUIElement | null
const RULES: AnalysisRule[] = [
  detectHeader,
  detectNavBar,
  detectSidebar,
  detectModal,
  detectTable,
  detectForm,
  detectButton,
  detectCard,
  detectFooter,
  detectImageRegion,
]

// ─── Layout notes ─────────────────────────────────────────────────────────────

function buildLayoutNotes(ctx: ImageContext): string[] {
  const notes: string[] = []

  const isDark = ctx.overallBrightness.mean < 0.35
  const isLight = ctx.overallBrightness.mean > 0.75
  if (isDark)  notes.push('The screenshot appears to use a dark UI theme.')
  if (isLight) notes.push('The screenshot uses a light UI theme.')

  const isHighContrast = ctx.overallBrightness.std > 0.20
  if (isHighContrast) notes.push('High contrast between regions suggests a complex, multi-section layout.')

  const seemsNarrow = ctx.w < 480
  const seemsMobile = ctx.w < 768
  if (seemsNarrow)  notes.push('The image is narrow — this may be a mobile or narrow viewport screenshot.')
  else if (seemsMobile) notes.push('The image width suggests a tablet or mobile viewport.')
  else              notes.push('The image width is consistent with a desktop viewport.')

  return notes
}

// ─── Suggested testing areas (from elements) ─────────────────────────────────

function buildSuggestedAreas(elements: DetectedUIElement[]): string[] {
  const seen = new Set<string>()
  const areas: string[] = []
  for (const el of elements) {
    for (const area of el.testingAreas) {
      if (!seen.has(area)) { seen.add(area); areas.push(area) }
    }
  }
  return areas
}

// ─── Public API ───────────────────────────────────────────────────────────────

export const SCREENSHOT_DISCLAIMER =
  'Some functionality cannot be determined from the screenshot and should be verified manually. ' +
  'This analysis detects visual structural patterns only — it cannot read text, determine ' +
  'functionality, or identify specific features with certainty. All findings are suggestions ' +
  'for the QA tester to investigate.'

/**
 * Analyses a screenshot image file using the Canvas API and returns a
 * ScreenshotAnalysisResult.  Returns null if the image cannot be decoded.
 */
export async function analyseScreenshot(
  file: File,
): Promise<ScreenshotAnalysisResult> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      const canvas = document.createElement('canvas')
      // Cap resolution to keep analysis fast
      const MAX_DIM = 800
      const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height))
      canvas.width  = Math.round(img.width  * scale)
      canvas.height = Math.round(img.height * scale)

      const ctx2d = canvas.getContext('2d')
      if (!ctx2d) { reject(new Error('Canvas 2D context unavailable')); return }

      ctx2d.drawImage(img, 0, 0, canvas.width, canvas.height)
      const { data } = ctx2d.getImageData(0, 0, canvas.width, canvas.height)

      const ctx = buildContext(data, canvas.width, canvas.height)

      const elements: DetectedUIElement[] = []
      for (const rule of RULES) {
        const result = rule(ctx)
        if (result) elements.push(result)
      }

      resolve({
        imageWidth:  img.width,
        imageHeight: img.height,
        elements,
        layoutNotes:           buildLayoutNotes(ctx),
        disclaimer:            SCREENSHOT_DISCLAIMER,
        suggestedTestingAreas: buildSuggestedAreas(elements),
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not decode the image file.'))
    }

    img.src = url
  })
}

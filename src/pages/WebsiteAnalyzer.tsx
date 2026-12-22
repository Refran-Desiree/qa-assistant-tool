import { useState, useRef, type FormEvent, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Globe,
  Search,
  X,
  Image as ImageIcon,
  AlertCircle,
  Clock,
  History,
  Trash2,
  Layers,
  ArrowRight,
  CheckCircle2,
  Plus,
  Cpu,
  PenLine,
  ChevronDown,
  Camera,
  Microscope,
  Info,
  LayoutDashboard,
  MousePointerClick,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import { analyzeUrl, isValidUrl, normaliseUrl } from '../services/analyzerService'
import { buildFeaturesSnapshot, createManualFeature } from '../services/featureDetectionService'
import { analyseScreenshot } from '../services/screenshotAnalysisService'
import { setSnapshot } from '../store/featuresStore'
import { AnalysisResults } from './analyzer/AnalysisResults'
import type { AnalysisResult, AnalysisHistoryItem, AnalysisStatus, FeaturesSnapshot, FeatureCategory, DetectedFeature } from '../types/analyzer'
import type { ScreenshotAnalysisResult, DetectedUIElement, UIElementType } from '../services/screenshotAnalysisService'

// ─── Screenshot upload panel ──────────────────────────────────────────────────

// ─── Screenshot upload + analysis panel ──────────────────────────────────────

interface ScreenshotPanelProps {
  file: File | null
  previewUrl: string | null
  analysing: boolean
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onClear: () => void
  onAnalyse: () => void
}

function ScreenshotPanel({ file, previewUrl, analysing, onFileChange, onClear, onAnalyse }: ScreenshotPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div>
      <p className="text-xs font-medium text-slate-600 mb-2">
        Screenshot Analysis
        <span className="ml-1.5 text-slate-400 font-normal">(optional)</span>
      </p>

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full flex flex-col items-center justify-center gap-2 px-4 py-5 border-2 border-dashed border-slate-200 rounded-lg hover:border-brand-300 hover:bg-brand-50/30 transition-colors group"
        >
          <Camera className="h-5 w-5 text-slate-300 group-hover:text-brand-400 transition-colors" aria-hidden="true" />
          <span className="text-xs text-slate-400 group-hover:text-brand-500 transition-colors">
            Upload screenshot to analyse UI elements
          </span>
        </button>
      ) : (
        <div className="space-y-2">
          <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded screenshot"
                className="w-full max-h-40 object-contain"
              />
            ) : (
              <div className="flex items-center gap-3 px-4 py-3">
                <ImageIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <span className="text-xs text-slate-600 truncate">{file.name}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClear}
              className="absolute top-2 right-2 flex items-center justify-center w-6 h-6 rounded-full bg-slate-900/60 text-white hover:bg-slate-900/80 transition-colors"
              aria-label="Remove screenshot"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={analysing ? undefined : <Microscope />}
            loading={analysing}
            onClick={onAnalyse}
            className="w-full justify-center"
          >
            {analysing ? 'Analysing screenshot…' : 'Analyse Screenshot'}
          </Button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={onFileChange}
        className="sr-only"
        aria-label="Upload screenshot"
      />

      <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
        Detects UI patterns visually. Cannot determine functionality — all findings require manual verification.
      </p>
    </div>
  )
}

// ─── Screenshot analysis results panel ───────────────────────────────────────

const ELEMENT_ICON: Record<UIElementType, React.ReactNode> = {
  'navigation-bar': <LayoutDashboard className="h-3.5 w-3.5" />,
  'form':           <MousePointerClick className="h-3.5 w-3.5" />,
  'input-field':    <MousePointerClick className="h-3.5 w-3.5" />,
  'button':         <MousePointerClick className="h-3.5 w-3.5" />,
  'table':          <LayoutDashboard className="h-3.5 w-3.5" />,
  'card':           <LayoutDashboard className="h-3.5 w-3.5" />,
  'modal':          <Layers className="h-3.5 w-3.5" />,
  'image-region':   <Camera className="h-3.5 w-3.5" />,
  'sidebar':        <LayoutDashboard className="h-3.5 w-3.5" />,
  'footer':         <LayoutDashboard className="h-3.5 w-3.5" />,
  'header':         <LayoutDashboard className="h-3.5 w-3.5" />,
}

function ScreenshotAnalysisPanel({ analysis }: { analysis: ScreenshotAnalysisResult }) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set([0]))

  function toggle(i: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  return (
    <Card padding="none">
      {/* Header */}
      <div className="flex items-start gap-3 px-5 pt-4 pb-4 border-b border-slate-100">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-50 text-purple-600 shrink-0">
          <Camera className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800">Screenshot Analysis Results</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {analysis.imageWidth}×{analysis.imageHeight}px · {analysis.elements.length} potential UI element{analysis.elements.length !== 1 ? 's' : ''} detected
          </p>
        </div>
      </div>

      <div className="px-5 py-4 space-y-4">
        {/* Disclaimer */}
        <div className="flex gap-2.5 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg">
          <Info className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-amber-800 leading-relaxed">{analysis.disclaimer}</p>
        </div>

        {/* Layout notes */}
        {analysis.layoutNotes.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Layout Observations</p>
            <ul className="space-y-1">
              {analysis.layoutNotes.map((note, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                  <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Detected elements */}
        {analysis.elements.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">
            No clear UI element patterns were detected. The image may be low contrast, very small, or not a standard UI screenshot.
          </p>
        ) : (
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Detected UI Elements
            </p>
            <div className="space-y-2">
              {analysis.elements.map((el: DetectedUIElement, i: number) => (
                <div
                  key={i}
                  className="border border-slate-200 rounded-lg overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggle(i)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50 transition-colors"
                    aria-expanded={expanded.has(i)}
                  >
                    <span className="shrink-0 flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 text-slate-500">
                      {ELEMENT_ICON[el.type]}
                    </span>
                    <span className="flex-1 text-xs font-medium text-slate-700">{el.label}</span>
                    <Badge
                      variant={el.confidence === 'likely' ? 'info' : 'neutral'}
                      size="sm"
                    >
                      {el.confidence === 'likely' ? 'Likely' : 'Possible'}
                    </Badge>
                    <ChevronDown
                      className={clsx('h-3.5 w-3.5 text-slate-400 transition-transform shrink-0', expanded.has(i) && 'rotate-180')}
                      aria-hidden="true"
                    />
                  </button>

                  {expanded.has(i) && (
                    <div className="border-t border-slate-100 px-3 py-3 bg-slate-50/50 space-y-3">
                      <p className="text-xs text-slate-600 leading-relaxed">{el.description}</p>

                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                          Suggested Testing Areas
                        </p>
                        <ul className="space-y-1">
                          {el.testingAreas.map((area, j) => (
                            <li key={j} className="flex items-start gap-2 text-xs text-slate-600">
                              <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-px">
                                {j + 1}
                              </span>
                              {area}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

// ─── Manual feature entry panel ──────────────────────────────────────────────

const FEATURE_CATEGORY_OPTIONS: { value: FeatureCategory; label: string }[] = [
  { value: 'authentication',  label: 'Authentication (Login / Logout)' },
  { value: 'registration',    label: 'Registration' },
  { value: 'profile',         label: 'Profile Management' },
  { value: 'search',          label: 'Search' },
  { value: 'filtering',       label: 'Filtering' },
  { value: 'sorting',         label: 'Sorting' },
  { value: 'navigation',      label: 'Navigation' },
  { value: 'forms',           label: 'Forms' },
  { value: 'file-upload',     label: 'File Upload' },
  { value: 'tables',          label: 'Data Tables' },
  { value: 'pagination',      label: 'Pagination' },
  { value: 'product',         label: 'Product Listing' },
  { value: 'shopping-cart',   label: 'Shopping Cart' },
  { value: 'checkout',        label: 'Checkout' },
  { value: 'settings',        label: 'Settings' },
  { value: 'other',           label: 'Other' },
]

interface ManualFeaturePanelProps {
  sourceUrl: string
  existingFeatures: DetectedFeature[]
  onFeaturesAdded: (updated: DetectedFeature[]) => void
}

function ManualFeaturePanel({ sourceUrl, existingFeatures, onFeaturesAdded }: ManualFeaturePanelProps) {
  const [open, setOpen]           = useState(true)
  const [name, setName]           = useState('')
  const [category, setCategory]   = useState<FeatureCategory>('authentication')
  const [notes, setNotes]         = useState('')
  const [added, setAdded]         = useState<DetectedFeature[]>([])

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return

    const feature = createManualFeature(
      { name: name.trim(), category, sourceUrl, notes: notes.trim() || undefined },
      existingFeatures.length + added.length,
    )

    const updatedExisting = [...existingFeatures, feature]
    const updatedAdded    = [...added, feature]
    setAdded(updatedAdded)
    onFeaturesAdded(updatedExisting)
    setName('')
    setNotes('')
  }

  function removeAdded(id: string) {
    const updatedAdded    = added.filter((f) => f.id !== id)
    const updatedExisting = existingFeatures.filter((f) => f.id !== id)
    setAdded(updatedAdded)
    onFeaturesAdded(updatedExisting)
  }

  return (
    <Card padding="none" className="border-blue-200">
      {/* Header toggle */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-slate-50 transition-colors text-left"
        aria-expanded={open}
      >
        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-600 shrink-0">
          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-800">Add Features Manually</p>
          <p className="text-xs text-slate-500 mt-0.5">
            This is a JavaScript-rendered app. Tell the system which features exist so it can generate test scenarios.
          </p>
        </div>
        <ChevronDown
          className={clsx('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="border-t border-slate-100 px-5 py-4">
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Feature name */}
              <div className="flex-1">
                <label htmlFor="manual-feature-name" className="block text-xs font-medium text-slate-600 mb-1">
                  Feature name
                </label>
                <input
                  id="manual-feature-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Login, Patient Dashboard, Appointment Booking…"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors placeholder:text-slate-400"
                />
              </div>

              {/* Category */}
              <div className="sm:w-56">
                <label htmlFor="manual-feature-category" className="block text-xs font-medium text-slate-600 mb-1">
                  Category
                </label>
                <select
                  id="manual-feature-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FeatureCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors"
                >
                  {FEATURE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Notes (optional) */}
            <div>
              <label htmlFor="manual-feature-notes" className="block text-xs font-medium text-slate-600 mb-1">
                Notes <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="manual-feature-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief description of what this feature does…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400">
                Each feature you add will get a full set of test scenarios based on its category.
              </p>
              <Button
                type="submit"
                size="sm"
                icon={<Plus />}
                disabled={!name.trim()}
              >
                Add Feature
              </Button>
            </div>
          </form>

          {/* Added features list */}
          {added.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-600 mb-2">
                Added manually ({added.length})
              </p>
              <ul className="space-y-1.5">
                {added.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-medium text-slate-800 truncate">{f.name}</span>
                      <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                        {FEATURE_CATEGORY_OPTIONS.find((o) => o.value === f.category)?.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAdded(f.id)}
                      className="shrink-0 text-slate-300 hover:text-red-500 transition-colors"
                      aria-label={`Remove ${f.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

// ─── History sidebar ──────────────────────────────────────────────────────────

interface HistoryPanelProps {
  history: AnalysisHistoryItem[]
  onSelect: (url: string) => void
  onClear: () => void
}

function HistoryPanel({ history, onSelect, onClear }: HistoryPanelProps) {
  if (history.length === 0) return null

  return (
    <Card padding="none">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <History className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-700">Recent Analyses</span>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="text-[10px] text-slate-400 hover:text-red-500 flex items-center gap-1 transition-colors"
          aria-label="Clear history"
        >
          <Trash2 className="h-3 w-3" /> Clear
        </button>
      </div>
      <ul className="divide-y divide-slate-100">
        {history.map((item) => (
          <li key={`${item.url}-${item.analyzedAt}`}>
            <button
              type="button"
              onClick={() => onSelect(item.url)}
              className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition-colors"
            >
              <p className="text-xs font-medium text-slate-700 truncate">{item.pageTitle}</p>
              <p className="text-[10px] text-slate-400 truncate mt-0.5">{item.url}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                  {new Date(item.analyzedAt).toLocaleString()}
                </span>
                <Badge variant="neutral" size="sm">{item.pagesFound} pages</Badge>
                <Badge variant="neutral" size="sm">{item.formsFound} forms</Badge>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function WebsiteAnalyzer() {
  const [urlInput, setUrlInput]         = useState('')
  const [status, setStatus]             = useState<AnalysisStatus>('idle')
  const [result, setResult]             = useState<AnalysisResult | null>(null)
  const [errorMsg, setErrorMsg]         = useState<string | null>(null)
  const [history, setHistory]           = useState<AnalysisHistoryItem[]>([])
  const [featuresSnapshot, setFeaturesSnapshot] = useState<FeaturesSnapshot | null>(null)
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null)
  const [screenshotAnalysis, setScreenshotAnalysis] = useState<ScreenshotAnalysisResult | null>(null)
  const [screenshotAnalysing, setScreenshotAnalysing] = useState(false)
  const [screenshotError, setScreenshotError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  // ── URL validation ──────────────────────────────────────────────────────────
  const trimmed   = urlInput.trim()
  const urlValid  = trimmed.length > 0 && isValidUrl(trimmed)
  const isLoading = status === 'loading'

  // ── Screenshot handling ─────────────────────────────────────────────────────
  function handleScreenshotChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setScreenshotFile(file)
    setScreenshotAnalysis(null)
    setScreenshotError(null)
    if (file) {
      const reader = new FileReader()
      reader.onload = (ev) => setScreenshotPreview(ev.target?.result as string)
      reader.readAsDataURL(file)
    } else {
      setScreenshotPreview(null)
    }
  }

  function clearScreenshot() {
    setScreenshotFile(null)
    setScreenshotPreview(null)
    setScreenshotAnalysis(null)
    setScreenshotError(null)
  }

  async function handleAnalyseScreenshot() {
    if (!screenshotFile || screenshotAnalysing) return
    setScreenshotAnalysing(true)
    setScreenshotError(null)
    try {
      const result = await analyseScreenshot(screenshotFile)
      setScreenshotAnalysis(result)
    } catch (err) {
      setScreenshotError(err instanceof Error ? err.message : 'Screenshot analysis failed.')
    } finally {
      setScreenshotAnalysing(false)
    }
  }

  // ── Analysis ────────────────────────────────────────────────────────────────
  async function handleAnalyze(e: FormEvent) {
    e.preventDefault()
    if (!urlValid || isLoading) return

    // Cancel any in-flight request
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setStatus('loading')
    setErrorMsg(null)
    setResult(null)
    setFeaturesSnapshot(null)

    try {
      const data = await analyzeUrl(trimmed, { signal: controller.signal })

      // ── Feature detection ──────────────────────────────────────────────────
      const snap = buildFeaturesSnapshot(data)
      setSnapshot(snap)           // persist to store (shared with Features page)
      setFeaturesSnapshot(snap)   // local state for the inline banner

      setResult(data)
      setStatus('success')

      // Prepend to history, keep last 10
      const item: AnalysisHistoryItem = {
        url:         data.url,
        pageTitle:   data.pageTitle,
        analyzedAt:  data.analyzedAt,
        pagesFound:  data.pages.length,
        formsFound:  data.forms.length,
      }
      setHistory((prev) => [item, ...prev.filter((h) => h.url !== data.url)].slice(0, 10))
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setStatus('error')
      setErrorMsg(
        err instanceof Error ? err.message : 'An unexpected error occurred.',
      )
    }
  }

  function handleCancel() {
    abortRef.current?.abort()
    setStatus('idle')
    setErrorMsg(null)
  }

  function handleSelectHistory(url: string) {
    setUrlInput(url)
    setResult(null)
    setStatus('idle')
    setErrorMsg(null)
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Analyzer"
        subtitle="Enter a website URL to identify pages, UI elements, and potential testing areas."
      />

      {/* ── Input card ─────────────────────────────────────────────────────── */}
      <Card padding="lg">
        <form onSubmit={handleAnalyze} noValidate>
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left — URL + submit */}
            <div className="flex-1 space-y-3">
              <div>
                <label htmlFor="analyzer-url" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Website URL
                </label>
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center gap-2 px-3 py-2.5 border border-slate-300 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-0 focus-within:border-brand-500 transition-colors">
                    <Globe className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <input
                      id="analyzer-url"
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com"
                      className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={isLoading}
                    />
                    {urlInput && (
                      <button
                        type="button"
                        onClick={() => { setUrlInput(''); setResult(null); setStatus('idle'); setErrorMsg(null) }}
                        className="text-slate-300 hover:text-slate-500 transition-colors"
                        aria-label="Clear URL"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {isLoading ? (
                    <Button type="button" variant="danger" size="md" onClick={handleCancel}>
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      icon={<Search />}
                      disabled={!urlValid}
                      loading={isLoading}
                    >
                      Analyze Website
                    </Button>
                  )}
                </div>

                {trimmed.length > 0 && !urlValid && (
                  <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    Please enter a valid URL (e.g. https://example.com)
                  </p>
                )}
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                The analyzer fetches the page HTML through a CORS proxy and parses it
                client-side. Only the root page is analyzed. JavaScript-rendered
                content, iframes, and pages behind authentication are not visible.
              </p>
            </div>

            {/* Divider */}
            <div className="hidden lg:block w-px bg-slate-200 self-stretch" aria-hidden="true" />
            <div className="block lg:hidden border-t border-slate-100" aria-hidden="true" />

            {/* Right — Screenshot */}
            <div className="lg:w-64">
              <ScreenshotPanel
                file={screenshotFile}
                previewUrl={screenshotPreview}
                analysing={screenshotAnalysing}
                onFileChange={handleScreenshotChange}
                onClear={clearScreenshot}
                onAnalyse={handleAnalyseScreenshot}
              />
            </div>
          </div>
        </form>
      </Card>

      {/* ── Loading state ───────────────────────────────────────────────────── */}
      {isLoading && (
        <Card padding="lg">
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-4 border-slate-200" />
              <div className="absolute inset-0 w-12 h-12 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700">Fetching and analyzing…</p>
              <p className="text-xs text-slate-400 mt-1">
                Trying proxy servers for{' '}
                <span className="font-mono">{normaliseUrl(trimmed)}</span>
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Up to 3 proxies will be attempted automatically
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* ── Error state ─────────────────────────────────────────────────────── */}
      {status === 'error' && errorMsg && (
        <Card padding="md" className="border-red-200 bg-red-50">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-red-700">Analysis failed</p>
              {/* Render each line of the error message separately */}
              {errorMsg.split('\n').map((line, i) =>
                line.trim() ? (
                  <p key={i} className="text-xs text-red-600 mt-1 leading-relaxed">{line}</p>
                ) : null
              )}
              <button
                type="button"
                onClick={() => { setStatus('idle'); setErrorMsg(null) }}
                className="mt-3 text-xs font-medium text-red-700 underline hover:text-red-900"
              >
                Dismiss and try again
              </button>

            </div>
          </div>
        </Card>
      )}

      {/* ── Results ─────────────────────────────────────────────────────────── */}
      {status === 'success' && result && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-800">Analysis Results</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {result.pageTitle} · analyzed {new Date(result.analyzedAt).toLocaleTimeString()}
              </p>
            </div>
            <Badge
              variant={result.possiblyBlocked ? 'warning' : 'success'}
              dot
              size="sm"
            >
              {result.possiblyBlocked ? 'Possibly blocked' : 'Success'}
            </Badge>
          </div>

          {/* ── Feature detection result banner ──────────────────────────── */}
          {featuresSnapshot && (
            <Card padding="md" className={
              featuresSnapshot.features.length > 0
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-slate-200 bg-slate-50'
            }>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className={`flex items-center justify-center w-9 h-9 rounded-lg shrink-0 ${
                    featuresSnapshot.features.length > 0
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {featuresSnapshot.features.length > 0
                      ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      : <Layers className="h-5 w-5" aria-hidden="true" />
                    }
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-800">
                        {featuresSnapshot.features.length > 0
                          ? `${featuresSnapshot.features.length} testable feature${featuresSnapshot.features.length !== 1 ? 's' : ''} detected`
                          : 'No features auto-detected'}
                      </p>
                      {result.isSpa && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200">
                          <Cpu className="h-3 w-3" aria-hidden="true" />
                          JavaScript App
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {featuresSnapshot.features.length > 0
                        ? `${featuresSnapshot.features.filter(f => f.confidence === 'confirmed').length} confirmed · ${featuresSnapshot.features.filter(f => f.confidence === 'likely').length} likely · ${featuresSnapshot.features.filter(f => f.confidence === 'potential').length} potential`
                        : result.isSpa
                        ? 'SPA detected — features inferred from URL path. Add more features manually below.'
                        : 'The page may use non-standard markup. Add features manually below.'}
                    </p>
                  </div>
                </div>
                {featuresSnapshot.features.length > 0 && (
                  <Link to="/features">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ArrowRight />}
                      iconPosition="right"
                    >
                      View Features
                    </Button>
                  </Link>
                )}
              </div>

              {/* Compact feature pill list */}
              {featuresSnapshot.features.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-emerald-200">
                  {featuresSnapshot.features.map((f) => (
                    <span
                      key={f.id}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${
                        f.confidence === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : f.confidence === 'likely'
                          ? 'bg-sky-50 text-sky-700 ring-sky-200'
                          : 'bg-amber-50 text-amber-700 ring-amber-200'
                      }`}
                    >
                      {f.name}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* ── Manual feature entry — shown for SPA pages ───────────────── */}
          {featuresSnapshot && result.isSpa && (
            <ManualFeaturePanel
              sourceUrl={result.url}
              existingFeatures={featuresSnapshot.features}
              onFeaturesAdded={(updated) => {
                const newSnap = { ...featuresSnapshot, features: updated }
                setFeaturesSnapshot(newSnap)
                setSnapshot(newSnap)
              }}
            />
          )}

          <AnalysisResults result={result} />
        </>
      )}

      {/* ── Screenshot analysis results ──────────────────────────────────────── */}
      {screenshotAnalysis && (
        <ScreenshotAnalysisPanel analysis={screenshotAnalysis} />
      )}
      {screenshotError && (
        <Card padding="md" className="border-red-200 bg-red-50">
          <div className="flex gap-3">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-red-700">Screenshot analysis failed</p>
              <p className="text-xs text-red-600 mt-1">{screenshotError}</p>
            </div>
          </div>
        </Card>
      )}

      {/* ── Idle empty state ─────────────────────────────────────────────────── */}
      {status === 'idle' && !screenshotAnalysis && (
        <Card padding="none">
          <EmptyState
            icon={<Globe />}
            title="No analysis yet"
            description="Enter a website URL above and click Analyze Website to inspect its pages, forms, and interactive elements."
            size="lg"
          />
        </Card>
      )}

      {/* Screenshot-only analysis (no URL) */}
      {status === 'idle' && screenshotAnalysis && (
        <ScreenshotAnalysisPanel analysis={screenshotAnalysis} />
      )}
      {status === 'idle' && screenshotError && (
        <Card padding="md" className="border-red-200 bg-red-50">
          <div className="flex gap-3">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-red-700">Screenshot analysis failed</p>
              <p className="text-xs text-red-600 mt-1">{screenshotError}</p>
            </div>
          </div>
        </Card>
      )}

      {/* ── History ──────────────────────────────────────────────────────────── */}
      <HistoryPanel
        history={history}
        onSelect={handleSelectHistory}
        onClear={() => setHistory([])}
      />
    </div>
  )
}

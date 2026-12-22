import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Layers,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  Globe,
  CheckCircle2,
  HelpCircle,
  AlertCircle,
  Trash2,
  ListChecks,
  ArrowRight,
  Info,
  X,
  CheckSquare,
  Square,
  AlertTriangle,
  ShieldAlert,
  Lightbulb,
  Copy,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useFeaturesStore } from '../store/featuresStore'
import { useTestCasesStore } from '../store/testCasesStore'
import { useScenariosStore } from '../store/scenariosStore'
import { analyseCoverage } from '../services/coverageAnalysisService'
import type { DetectedFeature, FeatureCategory, FeatureConfidence } from '../types/analyzer'
import type { CoverageGapSeverity, QaSuggestion, SuggestionCategory } from '../services/coverageAnalysisService'

// ─── Confidence display helpers ───────────────────────────────────────────────

const CONFIDENCE_CONFIG: Record<
  FeatureConfidence,
  { label: string; variant: BadgeVariant; icon: React.ReactNode; description: string }
> = {
  confirmed: {
    label: 'Confirmed',
    variant: 'success',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    description: 'Multiple strong signals found (e.g. matching form fields + page links)',
  },
  likely: {
    label: 'Likely',
    variant: 'info',
    icon: <Info className="h-3.5 w-3.5" />,
    description: 'One strong signal or two weaker signals found',
  },
  potential: {
    label: 'Potential',
    variant: 'warning',
    icon: <HelpCircle className="h-3.5 w-3.5" />,
    description: 'Single weak signal — review manually before creating test cases',
  },
}

// ─── Category display helpers ─────────────────────────────────────────────────

const CATEGORY_LABELS: Record<FeatureCategory, string> = {
  authentication:  'Authentication',
  registration:    'Registration',
  profile:         'Profile',
  search:          'Search',
  filtering:       'Filtering',
  sorting:         'Sorting',
  navigation:      'Navigation',
  forms:           'Forms',
  'file-upload':   'File Upload',
  tables:          'Tables',
  pagination:      'Pagination',
  product:         'Product',
  'shopping-cart': 'Shopping Cart',
  checkout:        'Checkout',
  settings:        'Settings',
  other:           'Other',
}

const CATEGORY_COLORS: Record<FeatureCategory, string> = {
  authentication:  'bg-brand-50 text-brand-700 ring-brand-200',
  registration:    'bg-teal-50 text-teal-700 ring-teal-200',
  profile:         'bg-purple-50 text-purple-700 ring-purple-200',
  search:          'bg-sky-50 text-sky-700 ring-sky-200',
  filtering:       'bg-indigo-50 text-indigo-700 ring-indigo-200',
  sorting:         'bg-violet-50 text-violet-700 ring-violet-200',
  navigation:      'bg-slate-100 text-slate-600 ring-slate-200',
  forms:           'bg-orange-50 text-orange-700 ring-orange-200',
  'file-upload':   'bg-rose-50 text-rose-700 ring-rose-200',
  tables:          'bg-cyan-50 text-cyan-700 ring-cyan-200',
  pagination:      'bg-slate-100 text-slate-600 ring-slate-200',
  product:         'bg-amber-50 text-amber-700 ring-amber-200',
  'shopping-cart': 'bg-lime-50 text-lime-700 ring-lime-200',
  checkout:        'bg-emerald-50 text-emerald-700 ring-emerald-200',
  settings:        'bg-slate-100 text-slate-600 ring-slate-200',
  other:           'bg-slate-100 text-slate-500 ring-slate-200',
}

function CategoryPill({ category }: { category: FeatureCategory }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ring-inset',
        CATEGORY_COLORS[category],
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  )
}

// ─── Evidence source label ────────────────────────────────────────────────────

const SOURCE_LABELS = {
  form:            'Form',
  'page-link':     'Page Link',
  'element-count': 'Element Count',
  'page-title':    'Page Title',
}

// ─── Feature card ─────────────────────────────────────────────────────────────

interface FeatureCardProps {
  feature: DetectedFeature
  selected: boolean
  onToggle: (id: string) => void
}

function FeatureCard({ feature, selected, onToggle }: FeatureCardProps) {
  const [expanded, setExpanded] = useState(false)
  const conf = CONFIDENCE_CONFIG[feature.confidence]

  return (
    <div
      className={clsx(
        'bg-white rounded-xl border shadow-sm transition-all',
        selected
          ? 'border-brand-400 ring-2 ring-brand-200'
          : 'border-slate-200 hover:border-slate-300',
      )}
    >
      {/* ── Card header ────────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3 p-4">
        {/* Checkbox */}
        <button
          type="button"
          onClick={() => onToggle(feature.id)}
          className="shrink-0 mt-0.5 text-slate-300 hover:text-brand-500 transition-colors focus-ring rounded"
          aria-label={selected ? `Deselect ${feature.name}` : `Select ${feature.name}`}
          aria-pressed={selected}
        >
          {selected
            ? <CheckSquare className="h-5 w-5 text-brand-600" />
            : <Square className="h-5 w-5" />}
        </button>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-800">{feature.name}</h3>
              <CategoryPill category={feature.category} />
            </div>
            <Badge variant={conf.variant} size="sm">
              <span className="flex items-center gap-1">
                {conf.icon}
                {feature.confidence === 'potential' ? 'Potential Feature' : conf.label}
              </span>
            </Badge>
          </div>

          {/* Source URL */}
          <a
            href={feature.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-brand-500 mt-1 transition-colors truncate max-w-xs"
            title={feature.sourceUrl}
          >
            <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
            {feature.sourceUrl}
          </a>

          {/* Evidence chips */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {feature.evidence.map((ev, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md text-[11px] text-slate-600"
                title={SOURCE_LABELS[ev.source]}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                {ev.description}
              </span>
            ))}
          </div>
        </div>

        {/* Expand toggle */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 text-slate-400 hover:text-slate-600 transition-colors focus-ring rounded mt-0.5"
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse details' : 'Expand details'}
        >
          {expanded
            ? <ChevronDown className="h-4 w-4" />
            : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {/* ── Expanded details ────────────────────────────────────────────────── */}
      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50 rounded-b-xl">
          {/* Confidence explanation */}
          <div className="flex items-start gap-2 mb-3">
            <span className="text-slate-400 shrink-0 mt-0.5" aria-hidden="true">
              {conf.icon}
            </span>
            <p className="text-xs text-slate-500">{conf.description}</p>
          </div>

          {/* Possible actions */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-1.5">Possible Actions to Test</p>
            <ul className="space-y-1">
              {feature.possibleActions.map((action, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                  <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-px">
                    {i + 1}
                  </span>
                  {action}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Filters ─────────────────────────────────────────────────────────────────

type ConfidenceFilter = FeatureConfidence | 'all'
type CategoryFilter   = FeatureCategory  | 'all'

// ─── Main page ────────────────────────────────────────────────────────────────

export function Features() {
  const navigate = useNavigate()
  const { snapshot, clearSnapshot } = useFeaturesStore()
  const { cases }     = useTestCasesStore()
  const { snapshot: scenariosSnap } = useScenariosStore()

  const features = snapshot?.features ?? []

  // ── Coverage analysis (live, derived from real test cases) ───────────────
  const coverage = useMemo(
    () => analyseCoverage(features, cases, scenariosSnap?.scenarios ?? []),
    [features, cases, scenariosSnap],
  )

  const [showCoverage, setShowCoverage]     = useState(true)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [activeSuggestionFeature, setActiveSuggestionFeature] = useState<string | null>(null)

  // ── Selection state ──────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<Set<string>>(new Set())

  function toggleFeature(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function selectAll() {
    setSelected(new Set(filtered.map((f) => f.id)))
  }

  function clearSelection() {
    setSelected(new Set())
  }

  // ── Filter state ─────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery]         = useState('')
  const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>('all')
  const [categoryFilter, setCategoryFilter]   = useState<CategoryFilter>('all')
  const [showFilters, setShowFilters]         = useState(false)

  // ── Derived data ─────────────────────────────────────────────────────────────
  const availableCategories = useMemo(
    () => Array.from(new Set(features.map((f) => f.category))).sort(),
    [features],
  )

  const filtered = useMemo(() => {
    let result = features
    if (confidenceFilter !== 'all') {
      result = result.filter((f) => f.confidence === confidenceFilter)
    }
    if (categoryFilter !== 'all') {
      result = result.filter((f) => f.category === categoryFilter)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          CATEGORY_LABELS[f.category].toLowerCase().includes(q) ||
          f.evidence.some((e) => e.description.toLowerCase().includes(q)),
      )
    }
    return result
  }, [features, confidenceFilter, categoryFilter, searchQuery])

  // Keep selection in sync when filters change
  const filteredIds = new Set(filtered.map((f) => f.id))
  const selectedAndVisible = [...selected].filter((id) => filteredIds.has(id))

  // Stats
  const confirmed = features.filter((f) => f.confidence === 'confirmed').length
  const likely    = features.filter((f) => f.confidence === 'likely').length
  const potential = features.filter((f) => f.confidence === 'potential').length
  const categories = new Set(features.map((f) => f.category)).size

  const hasActiveFilter =
    confidenceFilter !== 'all' || categoryFilter !== 'all' || searchQuery.trim().length > 0

  // ── Generate Test Scenarios handler ─────────────────────────────────────────
  function handleGenerateScenarios() {
    // Selection is already available as `selectedAndVisible` (array of IDs).
    // This function intentionally does nothing yet — the Test Scenarios
    // generation feature will be implemented in a future phase.
    // The selected IDs will be passed via router state when that phase ships.
    navigate('/scenarios', {
      state: {
        selectedFeatureIds: selectedAndVisible,
        sourceUrl: snapshot?.analyzedUrl,
      },
    })
  }

  // ── Empty state — no analysis run yet ────────────────────────────────────────
  if (!snapshot) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Features"
          subtitle="Manage and organize features identified for testing"
        />
        <Card padding="none">
          <EmptyState
            icon={<Layers />}
            title="No features detected yet"
            description="Run the Website Analyzer on a URL to automatically detect testable features."
            action={
              <Link to="/analyzer">
                <Button icon={<ArrowRight />} iconPosition="right" size="sm">
                  Go to Website Analyzer
                </Button>
              </Link>
            }
            size="lg"
          />
        </Card>
      </div>
    )
  }

  // ── Empty state — analysis ran but nothing found ──────────────────────────────
  if (features.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Features"
          subtitle="Manage and organize features identified for testing"
        />
        <Card padding="md" className="border-amber-200 bg-amber-50">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-800">No features detected</p>
              <p className="text-xs text-amber-700 mt-1">
                Analyzed: <span className="font-medium">{snapshot.pageTitle}</span> ({snapshot.analyzedUrl})
              </p>
              <p className="text-xs text-amber-600 mt-1">
                The page may be a JavaScript-rendered app, behind authentication, or use
                non-standard markup that the detection rules could not recognise.
              </p>
            </div>
          </div>
        </Card>
        <div className="flex gap-2">
          <Link to="/analyzer">
            <Button variant="secondary" size="sm">Re-analyze another URL</Button>
          </Link>
        </div>
      </div>
    )
  }

  // ── Main render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Features"
        subtitle={`Detected from ${snapshot.pageTitle}`}
        breadcrumb={[
          { label: 'Website Analyzer', href: '/analyzer' },
          { label: 'Features' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { clearSnapshot(); setSelected(new Set()) }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              aria-label="Clear detected features"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
            <Button
              icon={<ListChecks />}
              size="sm"
              disabled={selectedAndVisible.length === 0}
              onClick={handleGenerateScenarios}
            >
              Generate Test Scenarios
              {selectedAndVisible.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 bg-white/20 rounded text-xs">
                  {selectedAndVisible.length}
                </span>
              )}
            </Button>
          </div>
        }
      />

      {/* ── Stats strip ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Features', value: features.length, color: 'border-l-brand-500' },
          { label: 'Confirmed',      value: confirmed,        color: 'border-l-emerald-500' },
          { label: 'Likely',         value: likely,           color: 'border-l-sky-500' },
          { label: 'Categories',     value: categories,       color: 'border-l-purple-500' },
        ].map((stat) => (
          <Card key={stat.label} padding="sm" className={`border-l-4 ${stat.color}`}>
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{stat.value}</p>
          </Card>
        ))}
      </div>

      {/* ── Source info strip ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
        <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>Analyzed:</span>
        <a
          href={snapshot.analyzedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-600 hover:underline truncate font-medium"
        >
          {snapshot.analyzedUrl}
        </a>
        <span className="shrink-0">·</span>
        <span className="shrink-0">{new Date(snapshot.analyzedAt).toLocaleString()}</span>
      </div>

      {/* ── Toolbar ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-2">
        {/* Search */}
        <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition-colors">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search features…"
            className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-slate-300 hover:text-slate-500"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter toggle */}
        <Button
          variant="secondary"
          size="sm"
          icon={<Filter />}
          onClick={() => setShowFilters((v) => !v)}
          className={hasActiveFilter ? 'border-brand-400 text-brand-600' : ''}
        >
          Filters
          {hasActiveFilter && (
            <span className="ml-1.5 w-2 h-2 rounded-full bg-brand-500 shrink-0" aria-hidden="true" />
          )}
        </Button>
      </div>

      {/* ── Filter panel ─────────────────────────────────────────────────────── */}
      {showFilters && (
        <Card padding="md">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Confidence filter */}
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-600 mb-2">Confidence</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'confirmed', 'likely', 'potential'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setConfidenceFilter(c)}
                    className={clsx(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      confidenceFilter === c
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {c === 'all' ? 'All' : CONFIDENCE_CONFIG[c].label}
                    {c !== 'all' && (
                      <span className="ml-1 text-[10px] opacity-70">
                        ({features.filter((f) => f.confidence === c).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Category filter */}
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-600 mb-2">Category</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={clsx(
                    'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                    categoryFilter === 'all'
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                  )}
                >
                  All
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={clsx(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      categoryFilter === cat
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {CATEGORY_LABELS[cat]}
                    <span className="ml-1 text-[10px] opacity-70">
                      ({features.filter((f) => f.category === cat).length})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => { setConfidenceFilter('all'); setCategoryFilter('all'); setSearchQuery('') }}
              className="mt-3 text-xs text-brand-600 hover:text-brand-800 font-medium"
            >
              Clear all filters
            </button>
          )}
        </Card>
      )}

      {/* ── Selection toolbar ─────────────────────────────────────────────────── */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={selectedAndVisible.length === filtered.length ? clearSelection : selectAll}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 transition-colors"
            >
              {selectedAndVisible.length === filtered.length && filtered.length > 0
                ? <CheckSquare className="h-4 w-4 text-brand-600" />
                : <Square className="h-4 w-4" />}
              {selectedAndVisible.length === filtered.length && filtered.length > 0
                ? 'Deselect all'
                : 'Select all'}
            </button>

            {selectedAndVisible.length > 0 && (
              <span className="text-xs text-slate-500">
                <span className="font-semibold text-slate-800">{selectedAndVisible.length}</span> of{' '}
                {filtered.length} selected
              </span>
            )}
          </div>

          <p className="text-xs text-slate-400">
            {filtered.length} feature{filtered.length !== 1 ? 's' : ''}
            {hasActiveFilter && ' (filtered)'}
          </p>
        </div>
      )}

      {/* ── No results after filter ─────────────────────────────────────────── */}
      {filtered.length === 0 && (
        <Card padding="none">
          <EmptyState
            icon={<Search />}
            title="No features match your filters"
            description="Try adjusting the search query or filter settings."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => { setConfidenceFilter('all'); setCategoryFilter('all'); setSearchQuery('') }}
              >
                Clear filters
              </Button>
            }
            size="md"
          />
        </Card>
      )}

      {/* ── Feature list ──────────────────────────────────────────────────────── */}
      {filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((feature) => (
            <FeatureCard
              key={feature.id}
              feature={feature}
              selected={selected.has(feature.id)}
              onToggle={toggleFeature}
            />
          ))}
        </div>
      )}

      {/* ── Coverage Gaps ─────────────────────────────────────────────────── */}
      {features.length > 0 && (
        <Card padding="none">
          <button
            type="button"
            onClick={() => setShowCoverage((v) => !v)}
            className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50 transition-colors border-b border-slate-100"
            aria-expanded={showCoverage}
          >
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-50 text-amber-600 shrink-0">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">Potential Coverage Gaps</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {coverage.untestedFeatures.length > 0
                  ? `${coverage.untestedFeatures.length} feature${coverage.untestedFeatures.length !== 1 ? 's' : ''} have no test cases`
                  : 'Based on your current test cases'}
              </p>
            </div>
            <Badge
              variant={coverage.overallHealthScore >= 60 ? 'success' : coverage.overallHealthScore >= 30 ? 'warning' : 'danger'}
              size="sm"
            >
              {coverage.overallHealthScore}% coverage health
            </Badge>
            <ChevronDown className={clsx('h-4 w-4 text-slate-400 transition-transform shrink-0', showCoverage && 'rotate-180')} aria-hidden="true" />
          </button>

          {showCoverage && (
            <div className="px-5 py-4 space-y-4">
              {/* Disclaimer */}
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Missing coverage does not mean the application has defects. These are suggestions for areas worth testing that currently have no test cases.
              </p>

              {/* Summary stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Untested Features', value: coverage.untestedFeatures.length, variant: coverage.untestedFeatures.length > 0 ? 'danger' : 'success' },
                  { label: 'Positive-Only Features', value: coverage.positivesOnlyFeatures.length, variant: coverage.positivesOnlyFeatures.length > 0 ? 'warning' : 'success' },
                  { label: 'Total Gaps Found', value: coverage.features.reduce((s, f) => s + f.gaps.length, 0), variant: 'neutral' },
                ].map((s) => (
                  <div key={s.label} className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">{s.label}</p>
                    <p className="text-lg font-bold text-slate-800 mt-0.5">{s.value}</p>
                  </div>
                ))}
              </div>

              {/* Per-feature gap list */}
              {coverage.features.length > 0 && (
                <div className="space-y-3">
                  {coverage.features.map((fa) => {
                    if (fa.gaps.length === 0 && fa.testCaseCount > 0) return null
                    return (
                      <div key={fa.featureId} className="border border-slate-200 rounded-lg overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3 bg-slate-50">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-slate-800">{fa.featureName}</span>
                              <Badge variant="neutral" size="sm">{fa.testCaseCount} case{fa.testCaseCount !== 1 ? 's' : ''}</Badge>
                              <Badge variant={fa.coverageScore >= 60 ? 'success' : fa.coverageScore >= 30 ? 'warning' : 'danger'} size="sm">
                                Score: {fa.coverageScore}%
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{fa.existingCoverageNote}</p>
                          </div>
                        </div>
                        {fa.gaps.length > 0 && (
                          <ul className="divide-y divide-slate-100">
                            {fa.gaps.map((gap, i) => {
                              const sevColor: Record<CoverageGapSeverity, string> = {
                                critical:  'text-red-600 bg-red-50 border-red-200',
                                important: 'text-amber-700 bg-amber-50 border-amber-200',
                                suggested: 'text-slate-600 bg-slate-50 border-slate-200',
                              }
                              return (
                                <li key={i} className="px-4 py-3">
                                  <div className="flex items-start gap-2">
                                    <span className={clsx('shrink-0 mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded border', sevColor[gap.severity])}>
                                      {gap.severity}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-semibold text-slate-700">{gap.title}</p>
                                      <p className="text-xs text-slate-500 mt-0.5">{gap.description}</p>
                                      {gap.exampleTests.length > 0 && (
                                        <div className="mt-2 space-y-1">
                                          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Example tests to consider adding:</p>
                                          {gap.exampleTests.map((ex, j) => (
                                            <p key={j} className="text-xs text-slate-600 flex items-start gap-1.5">
                                              <Copy className="h-3 w-3 shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                                              {ex}
                                            </p>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                        {fa.testCaseCount === 0 && (
                          <div className="px-4 py-3 bg-red-50 border-t border-red-200">
                            <p className="text-xs text-red-700 font-medium">No test cases exist for this feature yet.</p>
                            <p className="text-xs text-red-600 mt-0.5">Select this feature and click "Generate Test Scenarios" to get started.</p>
                          </div>
                        )}
                        {/* Duplicate warning */}
                        {fa.potentialDuplicates.length > 0 && (
                          <div className="px-4 py-3 bg-purple-50 border-t border-purple-200">
                            <p className="text-xs text-purple-700 font-medium flex items-center gap-1.5">
                              <Copy className="h-3.5 w-3.5 shrink-0" />
                              {fa.potentialDuplicates.length} potential duplicate test case group{fa.potentialDuplicates.length !== 1 ? 's' : ''} detected
                            </p>
                            {fa.potentialDuplicates.map((dup, i) => (
                              <p key={i} className="text-xs text-purple-600 mt-1">{dup.reason}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* ── Advanced QA Suggestions ───────────────────────────────────────── */}
      {features.length > 0 && (
        <Card padding="none">
          <button
            type="button"
            onClick={() => setShowSuggestions((v) => !v)}
            className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
            aria-expanded={showSuggestions}
          >
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-50 text-brand-600 shrink-0">
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">Advanced QA Suggestions</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Structured testing recommendations across all QA dimensions — functional, security, accessibility, compatibility, and more.
              </p>
            </div>
            <ChevronDown className={clsx('h-4 w-4 text-slate-400 transition-transform shrink-0', showSuggestions && 'rotate-180')} aria-hidden="true" />
          </button>

          {showSuggestions && (
            <div className="border-t border-slate-100 px-5 py-4 space-y-4">
              <div className="px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-xs text-blue-700 leading-relaxed">
                  These are recommendations for the QA tester to consider, not confirmed issues. All checks should be performed under authorised testing conditions.
                </p>
              </div>

              {/* Feature selector */}
              {coverage.features.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveSuggestionFeature(null)}
                    className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      activeSuggestionFeature === null
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                  >
                    All Features
                  </button>
                  {coverage.features.map((fa) => (
                    <button
                      key={fa.featureId}
                      type="button"
                      onClick={() => setActiveSuggestionFeature(fa.featureId)}
                      className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                        activeSuggestionFeature === fa.featureId
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                    >
                      {fa.featureName}
                    </button>
                  ))}
                </div>
              )}

              {/* Suggestion cards */}
              {coverage.features
                .filter((fa) => activeSuggestionFeature === null || fa.featureId === activeSuggestionFeature)
                .map((fa) => (
                  <div key={fa.featureId}>
                    {coverage.features.length > 1 && activeSuggestionFeature === null && (
                      <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">{fa.featureName}</h3>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {fa.suggestions.map((sug: QaSuggestion, i: number) => {
                        const catColors: Record<SuggestionCategory, string> = {
                          functional:    'bg-brand-50   text-brand-700  border-brand-200',
                          ui:            'bg-slate-100  text-slate-600  border-slate-200',
                          validation:    'bg-amber-50   text-amber-700  border-amber-200',
                          negative:      'bg-red-50     text-red-700    border-red-200',
                          boundary:      'bg-sky-50     text-sky-700    border-sky-200',
                          'edge-case':   'bg-purple-50  text-purple-700 border-purple-200',
                          compatibility: 'bg-cyan-50    text-cyan-700   border-cyan-200',
                          accessibility: 'bg-teal-50    text-teal-700   border-teal-200',
                          security:      'bg-rose-50    text-rose-700   border-rose-200',
                          performance:   'bg-orange-50  text-orange-700 border-orange-200',
                        }
                        return (
                          <div key={i} className="border border-slate-200 rounded-lg p-3 space-y-2">
                            <div className="flex items-start gap-2">
                              <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                  <span className={clsx('text-[10px] font-semibold px-1.5 py-0.5 rounded border', catColors[sug.category])}>
                                    {sug.category.toUpperCase()}
                                  </span>
                                  {sug.coverage === 'partial' && (
                                    <span className="text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-medium">
                                      Partially covered
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs font-semibold text-slate-800">{sug.title}</p>
                                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{sug.description}</p>
                              </div>
                            </div>
                            <ul className="space-y-1 pl-1">
                              {sug.checks.map((check, j) => (
                                <li key={j} className="flex items-start gap-2 text-xs text-slate-600">
                                  <span className="shrink-0 w-3.5 h-3.5 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[9px] font-bold mt-px">{j + 1}</span>
                                  {check}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      )}

      {/* ── Potential features disclaimer ──────────────────────────────────── */}
      {potential > 0 && (
        <div className="flex gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
          <HelpCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-xs text-amber-700">
            <span className="font-semibold">{potential} potential feature{potential !== 1 ? 's' : ''}</span> were
            detected from a single weak signal. Review these manually before selecting
            them for test scenario generation.
          </p>
        </div>
      )}

      {/* ── Bottom action bar (sticky when features selected) ─────────────── */}
      {selectedAndVisible.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 shadow-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium">
                {selectedAndVisible.length} feature{selectedAndVisible.length !== 1 ? 's' : ''} selected
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearSelection}
                className="text-xs text-slate-400 hover:text-white transition-colors"
              >
                Clear
              </button>
              <Button
                size="sm"
                icon={<ListChecks />}
                onClick={handleGenerateScenarios}
                className="bg-brand-500 hover:bg-brand-400 text-white border-0"
              >
                Generate Test Scenarios
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

import { useState, useMemo, useEffect } from 'react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import {
  ListChecks,
  Filter,
  Search,
  Trash2,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  ClipboardList,
  Layers,
  X,
  AlertTriangle,
  ArrowRight,
  Zap,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useFeaturesStore } from '../store/featuresStore'
import { useScenariosStore } from '../store/scenariosStore'
import { addTestCases, getTestCasesSnapshot } from '../store/testCasesStore'
import { convertScenariosToTestCases } from '../services/testCaseGenerationService'
import { generateScenarios } from '../services/scenarioGenerationService'
import type { TestScenario, ScenarioCategory } from '../types/scenarios'
import type { Priority } from '../data/mockData'
import type { FeatureCategory } from '../types/analyzer'

// ─── Display config ───────────────────────────────────────────────────────────

const CATEGORY_CONFIG: Record<
  ScenarioCategory,
  { label: string; variant: BadgeVariant; color: string }
> = {
  functional:    { label: 'Functional',    variant: 'default',  color: 'border-l-brand-500'   },
  positive:      { label: 'Positive',      variant: 'success',  color: 'border-l-emerald-500' },
  negative:      { label: 'Negative',      variant: 'danger',   color: 'border-l-red-500'     },
  validation:    { label: 'Validation',    variant: 'warning',  color: 'border-l-amber-500'   },
  boundary:      { label: 'Boundary',      variant: 'info',     color: 'border-l-sky-500'     },
  'edge-case':   { label: 'Edge Case',     variant: 'purple',   color: 'border-l-purple-500'  },
  ui:            { label: 'UI',            variant: 'neutral',  color: 'border-l-slate-400'   },
  usability:     { label: 'Usability',     variant: 'neutral',  color: 'border-l-teal-500'    },
  compatibility: { label: 'Compatibility', variant: 'info',     color: 'border-l-cyan-500'    },
  security:      { label: 'Security',      variant: 'danger',   color: 'border-l-rose-600'    },
}

const PRIORITY_CONFIG: Record<Priority, { variant: BadgeVariant; label: string }> = {
  critical: { variant: 'danger',   label: 'Critical' },
  high:     { variant: 'warning',  label: 'High'     },
  medium:   { variant: 'info',     label: 'Medium'   },
  low:      { variant: 'neutral',  label: 'Low'      },
}

const FEATURE_CATEGORY_LABELS: Partial<Record<FeatureCategory, string>> = {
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

// ─── Scenario card ────────────────────────────────────────────────────────────

interface ScenarioCardProps {
  scenario: TestScenario
  selected: boolean
  onToggle: (id: string) => void
}

function ScenarioCard({ scenario, selected, onToggle }: ScenarioCardProps) {
  const [expanded, setExpanded] = useState(false)
  const catConf  = CATEGORY_CONFIG[scenario.category]
  const priConf  = PRIORITY_CONFIG[scenario.priority]

  return (
    <div
      className={clsx(
        'bg-white rounded-xl border shadow-sm transition-all',
        `border-l-4 ${catConf.color}`,
        selected
          ? 'border-brand-400 ring-2 ring-brand-200'
          : 'border-slate-200 hover:border-slate-300',
        // Override left-border colour with selection ring without removing it
        selected && 'ring-offset-[-2px]',
      )}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3 p-4">
        {/* Checkbox */}
        <button
          type="button"
          onClick={() => onToggle(scenario.id)}
          className="shrink-0 mt-0.5 text-slate-300 hover:text-brand-500 transition-colors focus-ring rounded"
          aria-label={selected ? `Deselect ${scenario.title}` : `Select ${scenario.title}`}
          aria-pressed={selected}
        >
          {selected
            ? <CheckSquare className="h-5 w-5 text-brand-600" />
            : <Square className="h-5 w-5" />}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            {/* ID + title */}
            <div>
              <span className="font-mono text-[11px] text-slate-400 mr-2">{scenario.id}</span>
              <span className="text-sm font-semibold text-slate-800">{scenario.title}</span>
              {scenario.convertedToTestCase && (
                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Converted
                </span>
              )}
            </div>
            {/* Badges */}
            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
              <Badge variant={catConf.variant} size="sm">{catConf.label}</Badge>
              <Badge variant={priConf.variant} size="sm">{priConf.label}</Badge>
            </div>
          </div>

          {/* Feature + description */}
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {scenario.featureName}
            </span>
            <span className="text-xs text-slate-500 truncate">{scenario.description}</span>
          </div>
        </div>

        {/* Expand toggle */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 text-slate-400 hover:text-slate-600 transition-colors focus-ring rounded mt-0.5"
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse steps' : 'Expand steps'}
        >
          {expanded
            ? <ChevronDown className="h-4 w-4" />
            : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {/* ── Expanded steps ─────────────────────────────────────────────────── */}
      {expanded && (
        <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/60 rounded-b-xl">
          <p className="text-xs font-semibold text-slate-600 mb-2">
            Suggested Steps / Checks
          </p>
          <ol className="space-y-1.5">
            {scenario.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                <span className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-px">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          {scenario.category === 'security' && (
            <p className="mt-3 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-start gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              Security scenarios are checks to perform, not confirmed vulnerabilities.
              Always follow your organisation's authorised testing policy.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Group header ─────────────────────────────────────────────────────────────

function GroupHeader({
  label,
  count,
  selected,
  onSelectAll,
}: {
  label: string
  count: number
  selected: number
  onSelectAll: () => void
}) {
  return (
    <div className="flex items-center gap-3 py-2 px-1">
      <button
        type="button"
        onClick={onSelectAll}
        className="text-slate-400 hover:text-brand-600 transition-colors"
        aria-label={`Select all ${label} scenarios`}
      >
        {selected === count
          ? <CheckSquare className="h-4 w-4 text-brand-500" />
          : <Square className="h-4 w-4" />}
      </button>
      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex-1">
        {label}
      </h3>
      <span className="text-xs text-slate-400">{count} scenario{count !== 1 ? 's' : ''}</span>
    </div>
  )
}

// ─── Filter types ─────────────────────────────────────────────────────────────

type CategoryFilter = ScenarioCategory | 'all'
type PriorityFilter = Priority | 'all'
type FeatureFilter  = string | 'all'  // featureId or 'all'

// ─── Main page ────────────────────────────────────────────────────────────────

export function TestScenarios() {
  const location   = useLocation()
  const navigate   = useNavigate()
  const { snapshot: featuresSnap } = useFeaturesStore()
  const {
    snapshot,
    setScenariosSnapshot,
    clearScenariosSnapshot,
    deleteScenarios,
    markAsConverted,
  } = useScenariosStore()

  // ── Auto-generate when navigated from Features page ───────────────────────
  useEffect(() => {
    const state = location.state as
      | { selectedFeatureIds?: string[]; sourceUrl?: string }
      | null

    if (!state?.selectedFeatureIds?.length || !featuresSnap) return

    const selectedFeatures = featuresSnap.features.filter((f) =>
      state.selectedFeatureIds!.includes(f.id),
    )
    if (selectedFeatures.length === 0) return

    const newSnap = generateScenarios(
      selectedFeatures,
      state.sourceUrl ?? featuresSnap.analyzedUrl,
    )
    setScenariosSnapshot(newSnap)

    // Clear the router state so a page refresh doesn't re-generate
    window.history.replaceState({}, '')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const scenarios = snapshot?.scenarios ?? []

  // ── Selection ─────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<Set<string>>(new Set())

  function toggleScenario(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function selectGroup(ids: string[]) {
    setSelected((prev) => {
      const next = new Set(prev)
      const allSelected = ids.every((id) => next.has(id))
      if (allSelected) {
        ids.forEach((id) => next.delete(id))
      } else {
        ids.forEach((id) => next.add(id))
      }
      return next
    })
  }

  function selectAllVisible() {
    setSelected(new Set(filtered.map((s) => s.id)))
  }

  function clearSelection() {
    setSelected(new Set())
  }

  // ── Filters ───────────────────────────────────────────────────────────────
  const [searchQuery,      setSearchQuery]      = useState('')
  const [categoryFilter,   setCategoryFilter]   = useState<CategoryFilter>('all')
  const [priorityFilter,   setPriorityFilter]   = useState<PriorityFilter>('all')
  const [featureFilter,    setFeatureFilter]    = useState<FeatureFilter>('all')
  const [showFilters,      setShowFilters]      = useState(false)
  const [groupByFeature,   setGroupByFeature]   = useState(false)

  const uniqueFeatures = useMemo(
    () =>
      Array.from(
        new Map(scenarios.map((s) => [s.featureId, { id: s.featureId, name: s.featureName }])).values(),
      ),
    [scenarios],
  )

  const filtered = useMemo(() => {
    let result = scenarios
    if (categoryFilter !== 'all') result = result.filter((s) => s.category === categoryFilter)
    if (priorityFilter !== 'all') result = result.filter((s) => s.priority === priorityFilter)
    if (featureFilter  !== 'all') result = result.filter((s) => s.featureId === featureFilter)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          s.featureName.toLowerCase().includes(q),
      )
    }
    return result
  }, [scenarios, categoryFilter, priorityFilter, featureFilter, searchQuery])

  const filteredIds       = new Set(filtered.map((s) => s.id))
  const selectedVisible   = [...selected].filter((id) => filteredIds.has(id))
  const hasActiveFilter   =
    categoryFilter !== 'all' || priorityFilter !== 'all' ||
    featureFilter !== 'all' || searchQuery.trim().length > 0

  // Stats
  const totalCount     = scenarios.length
  const convertedCount = scenarios.filter((s) => s.convertedToTestCase).length
  const securityCount  = scenarios.filter((s) => s.category === 'security').length
  const featureCount   = new Set(scenarios.map((s) => s.featureId)).size

  // ── Group by feature ──────────────────────────────────────────────────────
  const groupedByFeature = useMemo(() => {
    if (!groupByFeature) return null
    const map = new Map<string, { name: string; scenarios: TestScenario[] }>()
    for (const s of filtered) {
      if (!map.has(s.featureId)) map.set(s.featureId, { name: s.featureName, scenarios: [] })
      map.get(s.featureId)!.scenarios.push(s)
    }
    return map
  }, [filtered, groupByFeature])

  // ── Actions ───────────────────────────────────────────────────────────────
  function handleDelete() {
    if (selectedVisible.length === 0) return
    deleteScenarios(selectedVisible)
    setSelected((prev) => {
      const next = new Set(prev)
      selectedVisible.forEach((id) => next.delete(id))
      return next
    })
  }

  function handleConvert() {
    // 1. Resolve the selected scenario objects
    const selectedScenarios = scenarios.filter((s) => selectedVisible.includes(s.id))
    if (selectedScenarios.length === 0) return

    // 2. Convert to test cases (offset by existing count so IDs don't collide)
    const existingCount = getTestCasesSnapshot()?.cases.length ?? 0
    const newCases = convertScenariosToTestCases(selectedScenarios, existingCount)

    // 3. Persist to test cases store
    addTestCases(newCases)

    // 4. Mark scenarios as converted in scenarios store
    markAsConverted(selectedVisible)

    // 5. Clear selection
    clearSelection()

    // 6. Navigate to test cases page so the tester sees the result
    navigate('/test-cases', {
      state: { convertedCount: newCases.length, fromScenarios: true },
    })
  }

  function handleGenerateMore() {
    if (!featuresSnap) return
    const existing = new Set(scenarios.map((s) => s.featureId))
    const newFeatures = featuresSnap.features.filter((f) => !existing.has(f.id))
    if (newFeatures.length === 0) return
    const newSnap = generateScenarios(
      [...featuresSnap.features],
      featuresSnap.analyzedUrl,
    )
    setScenariosSnapshot(newSnap)
  }

  // ── Empty state — no scenarios ────────────────────────────────────────────
  if (scenarios.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Test Scenarios"
          subtitle="High-level scenarios that define the scope of your testing"
        />
        <Card padding="none">
          <EmptyState
            icon={<ListChecks />}
            title="No test scenarios yet"
            description="Go to the Features page, select the features you want to test, and click Generate Test Scenarios."
            action={
              <div className="flex gap-2">
                <Link to="/features">
                  <Button variant="secondary" size="sm" icon={<Layers />}>
                    Go to Features
                  </Button>
                </Link>
                {featuresSnap && (
                  <Button
                    size="sm"
                    icon={<Zap />}
                    onClick={() => {
                      const snap = generateScenarios(
                        featuresSnap.features,
                        featuresSnap.analyzedUrl,
                      )
                      setScenariosSnapshot(snap)
                    }}
                  >
                    Generate from All Features
                  </Button>
                )}
              </div>
            }
            size="lg"
          />
        </Card>
      </div>
    )
  }

  // ── Main render ───────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Test Scenarios"
        subtitle={`${totalCount} scenarios from ${featureCount} feature${featureCount !== 1 ? 's' : ''}`}
        breadcrumb={[
          { label: 'Features', href: '/features' },
          { label: 'Test Scenarios' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {selectedVisible.length > 0 && (
              <>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 />}
                  onClick={handleDelete}
                >
                  Delete ({selectedVisible.length})
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ClipboardList />}
                  onClick={handleConvert}
                >
                  Convert to Test Cases
                </Button>
              </>
            )}
            {featuresSnap && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Zap />}
                onClick={handleGenerateMore}
              >
                Regenerate
              </Button>
            )}
            <button
              type="button"
              onClick={() => { clearScenariosSnapshot(); clearSelection() }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </button>
          </div>
        }
      />

      {/* ── Stats strip ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Scenarios', value: totalCount,     color: 'border-l-brand-500'   },
          { label: 'Features Covered', value: featureCount,  color: 'border-l-purple-500'  },
          { label: 'Converted',        value: convertedCount, color: 'border-l-emerald-500' },
          { label: 'Security Checks',  value: securityCount,  color: 'border-l-rose-500'    },
        ].map((stat) => (
          <Card key={stat.label} padding="sm" className={`border-l-4 ${stat.color}`}>
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{stat.value}</p>
          </Card>
        ))}
      </div>

      {/* ── Toolbar ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition-colors">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search scenarios, features, IDs…"
            className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')}
              className="text-slate-300 hover:text-slate-500" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Filter />}
            onClick={() => setShowFilters((v) => !v)}
            className={hasActiveFilter ? 'border-brand-400 text-brand-600' : ''}
          >
            Filters
            {hasActiveFilter && <span className="ml-1.5 w-2 h-2 rounded-full bg-brand-500 shrink-0" />}
          </Button>
          <button
            type="button"
            onClick={() => setGroupByFeature((v) => !v)}
            className={clsx(
              'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors',
              groupByFeature
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400',
            )}
          >
            Group by Feature
          </button>
        </div>
      </div>

      {/* ── Filter panel ──────────────────────────────────────────────────── */}
      {showFilters && (
        <Card padding="md">
          <div className="flex flex-col gap-4">
            {/* Category */}
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Category</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', ...Object.keys(CATEGORY_CONFIG)] as (CategoryFilter)[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(c)}
                    className={clsx(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      categoryFilter === c
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {c === 'all' ? 'All' : CATEGORY_CONFIG[c as ScenarioCategory].label}
                    {c !== 'all' && (
                      <span className="ml-1 text-[10px] opacity-70">
                        ({scenarios.filter((s) => s.category === c).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Priority */}
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Priority</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'critical', 'high', 'medium', 'low'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={clsx(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      priorityFilter === p
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {p === 'all' ? 'All' : PRIORITY_CONFIG[p].label}
                    {p !== 'all' && (
                      <span className="ml-1 text-[10px] opacity-70">
                        ({scenarios.filter((s) => s.priority === p).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Feature */}
            {uniqueFeatures.length > 1 && (
              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">Feature</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFeatureFilter('all')}
                    className={clsx(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      featureFilter === 'all'
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    All Features
                  </button>
                  {uniqueFeatures.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFeatureFilter(f.id)}
                      className={clsx(
                        'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                        featureFilter === f.id
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                      )}
                    >
                      {f.name}
                      <span className="ml-1 text-[10px] opacity-70">
                        ({scenarios.filter((s) => s.featureId === f.id).length})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all')
                setPriorityFilter('all')
                setFeatureFilter('all')
                setSearchQuery('')
              }}
              className="mt-3 text-xs text-brand-600 hover:text-brand-800 font-medium"
            >
              Clear all filters
            </button>
          )}
        </Card>
      )}

      {/* ── Security notice ────────────────────────────────────────────────── */}
      {securityCount > 0 && (
        <div className="flex gap-3 px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl">
          <AlertTriangle className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-xs text-rose-700">
            <span className="font-semibold">{securityCount} security scenario{securityCount !== 1 ? 's' : ''}</span> are
            included. These are checks to perform under authorised testing conditions,
            not confirmed vulnerabilities. Always follow your organisation's security testing policy.
          </p>
        </div>
      )}

      {/* ── Select-all / count bar ─────────────────────────────────────────── */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={selectedVisible.length === filtered.length ? clearSelection : selectAllVisible}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 transition-colors"
            >
              {selectedVisible.length === filtered.length && filtered.length > 0
                ? <CheckSquare className="h-4 w-4 text-brand-600" />
                : <Square className="h-4 w-4" />}
              {selectedVisible.length === filtered.length && filtered.length > 0
                ? 'Deselect all'
                : 'Select all'}
            </button>
            {selectedVisible.length > 0 && (
              <span className="text-xs text-slate-500">
                <span className="font-semibold text-slate-800">{selectedVisible.length}</span> of{' '}
                {filtered.length} selected
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            {filtered.length} scenario{filtered.length !== 1 ? 's' : ''}
            {hasActiveFilter && ' (filtered)'}
          </p>
        </div>
      )}

      {/* ── No filter results ──────────────────────────────────────────────── */}
      {filtered.length === 0 && (
        <Card padding="none">
          <EmptyState
            icon={<Search />}
            title="No scenarios match your filters"
            description="Try adjusting the search or filter settings."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCategoryFilter('all')
                  setPriorityFilter('all')
                  setFeatureFilter('all')
                  setSearchQuery('')
                }}
              >
                Clear filters
              </Button>
            }
            size="md"
          />
        </Card>
      )}

      {/* ── Scenario list ──────────────────────────────────────────────────── */}
      {filtered.length > 0 && !groupByFeature && (
        <div className="space-y-2">
          {filtered.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              selected={selected.has(scenario.id)}
              onToggle={toggleScenario}
            />
          ))}
        </div>
      )}

      {/* ── Grouped by feature ─────────────────────────────────────────────── */}
      {filtered.length > 0 && groupByFeature && groupedByFeature && (
        <div className="space-y-6">
          {Array.from(groupedByFeature.entries()).map(([featureId, group]) => {
            const groupIds = group.scenarios.map((s) => s.id)
            const selectedInGroup = groupIds.filter((id) => selected.has(id)).length
            const featureCat = group.scenarios[0]?.featureCategory
            const catLabel = featureCat ? FEATURE_CATEGORY_LABELS[featureCat] : ''

            return (
              <div key={featureId}>
                <GroupHeader
                  label={`${group.name}${catLabel ? ` · ${catLabel}` : ''}`}
                  count={group.scenarios.length}
                  selected={selectedInGroup}
                  onSelectAll={() => selectGroup(groupIds)}
                />
                <div className="space-y-2 mt-1">
                  {group.scenarios.map((scenario) => (
                    <ScenarioCard
                      key={scenario.id}
                      scenario={scenario}
                      selected={selected.has(scenario.id)}
                      onToggle={toggleScenario}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Sticky action bar ──────────────────────────────────────────────── */}
      {selectedVisible.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 shadow-xl flex items-center justify-between gap-4 flex-wrap">
            <span className="text-sm font-medium">
              {selectedVisible.length} scenario{selectedVisible.length !== 1 ? 's' : ''} selected
            </span>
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
                variant="danger"
                icon={<Trash2 />}
                onClick={handleDelete}
              >
                Delete
              </Button>
              <Button
                size="sm"
                icon={<ClipboardList />}
                iconPosition="right"
                onClick={handleConvert}
                className="bg-brand-500 hover:bg-brand-400 border-0"
              >
                Convert to Test Cases
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

import { useState, useMemo, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  PlayCircle,
  CheckCircle2,
  XCircle,
  Ban,
  Clock,
  RefreshCw,
  ClipboardList,
  ChevronRight,
  ChevronDown,
  Save,
  X,
  Upload,
  AlertTriangle,
  BarChart3,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useTestCasesStore } from '../store/testCasesStore'
import { useExecutionStore, nextResultId } from '../store/executionStore'
import type { TestCase, TestCaseStatus, TestCaseSeverity } from '../types/testCases'
import type { ExecutionResult } from '../types/execution'
import type { Priority } from '../data/mockData'

// ─── Display config ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<TestCaseStatus, { label: string; variant: BadgeVariant; icon: React.ReactNode }> = {
  'not-run': { label: 'Not Run', variant: 'neutral', icon: <Clock className="h-3.5 w-3.5" />        },
  pass:      { label: 'Pass',    variant: 'success', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  fail:      { label: 'Fail',    variant: 'danger',  icon: <XCircle className="h-3.5 w-3.5" />      },
  blocked:   { label: 'Blocked', variant: 'warning', icon: <Ban className="h-3.5 w-3.5" />          },
  retest:    { label: 'Retest',  variant: 'info',    icon: <RefreshCw className="h-3.5 w-3.5" />    },
}

const PRIORITY_CONFIG: Record<Priority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info'    },
  low:      { label: 'Low',      variant: 'neutral' },
}

const SEVERITY_OPTIONS: TestCaseSeverity[] = ['critical', 'major', 'minor', 'trivial', 'n/a']

// ─── Execution panel for a single test case ───────────────────────────────────

interface ExecutionPanelProps {
  tc: TestCase
  existingResult: ExecutionResult | null
  onSave:  (partial: Partial<ExecutionResult> & { testCaseId: string }) => void
  onClose: () => void
}

function ExecutionPanel({ tc, existingResult, onSave, onClose }: ExecutionPanelProps) {
  const [status,          setStatus]          = useState<TestCaseStatus>(existingResult?.status ?? tc.status)
  const [actualResult,    setActualResult]    = useState(existingResult?.actualResult ?? tc.actualResult ?? '')
  const [failSeverity,    setFailSeverity]    = useState<TestCaseSeverity>(existingResult?.failSeverity ?? tc.severity)
  const [stepsToRepro,    setStepsToRepro]    = useState(existingResult?.stepsToReproduce ?? '')
  const [notes,           setNotes]           = useState(existingResult?.notes ?? tc.notes ?? '')
  const [tester,          setTester]          = useState(existingResult?.tester ?? '')
  const [screenshot,      setScreenshot]      = useState(existingResult?.screenshotDataUrl ?? '')
  const [screenshotName,  setScreenshotName]  = useState('')

  const isFailed  = status === 'fail' || status === 'blocked'
  const inputCls  = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors bg-white resize-none'

  function handleScreenshot(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setScreenshotName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => setScreenshot((ev.target?.result as string) ?? '')
    reader.readAsDataURL(file)
  }

  function handleSave() {
    if (!actualResult.trim()) return
    onSave({
      testCaseId:       tc.id,
      status,
      actualResult:     actualResult.trim(),
      failSeverity,
      stepsToReproduce: stepsToRepro.trim(),
      notes:            notes.trim(),
      tester:           tester.trim(),
      screenshotDataUrl: screenshot,
      executedAt:       new Date().toISOString(),
    })
    onClose()
  }

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 shrink-0">
        <div className="min-w-0 flex-1">
          <span className="font-mono text-[11px] text-slate-400">{tc.id}</span>
          <h2 className="text-sm font-semibold text-slate-800 mt-0.5 leading-snug">{tc.title}</h2>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            <Badge variant={PRIORITY_CONFIG[tc.priority].variant} size="sm">{PRIORITY_CONFIG[tc.priority].label}</Badge>
            <Badge variant="neutral" size="sm">{tc.featureName}</Badge>
          </div>
        </div>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors shrink-0" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

        {/* Preconditions */}
        {tc.preconditions.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Preconditions</p>
            <ul className="space-y-1">
              {tc.preconditions.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                  <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold mt-px">{i + 1}</span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Expected result */}
        <div>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Expected Result</p>
          <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">{tc.expectedResult}</p>
        </div>

        {/* Test steps */}
        {tc.steps.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Test Steps</p>
            <ol className="space-y-1.5">
              {tc.steps.map((step) => (
                <li key={step.stepNumber} className="flex items-start gap-2.5 text-xs text-slate-700">
                  <span className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-px">{step.stepNumber}</span>
                  {step.action}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* ── Record result ── */}
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Record Execution Result</p>

          {/* Status selector */}
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">Status <span className="text-red-500">*</span></p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(STATUS_CONFIG) as TestCaseStatus[]).map((s) => {
                const cfg = STATUS_CONFIG[s]
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={clsx(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      status === s
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {cfg.icon} {cfg.label}
                  </button>
                )
              })}
            </div>
            <p className="text-[11px] text-amber-600 mt-1.5 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              Status must be set by the tester — it is never set automatically.
            </p>
          </div>

          {/* Actual result */}
          <div>
            <label htmlFor="exec-actual" className="block text-xs font-medium text-slate-600 mb-1.5">
              Actual Result <span className="text-red-500">*</span>
            </label>
            <textarea
              id="exec-actual"
              rows={3}
              value={actualResult}
              onChange={(e) => setActualResult(e.target.value)}
              placeholder="Describe exactly what happened when you executed the test…"
              className={clsx(inputCls, 'placeholder:text-slate-400')}
            />
          </div>

          {/* Tester name */}
          <div>
            <label htmlFor="exec-tester" className="block text-xs font-medium text-slate-600 mb-1.5">
              Tester Name
            </label>
            <input
              id="exec-tester"
              type="text"
              value={tester}
              onChange={(e) => setTester(e.target.value)}
              placeholder="Your name"
              className={inputCls}
            />
          </div>

          {/* Failure detail — only when fail/blocked */}
          {isFailed && (
            <div className="space-y-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
                <XCircle className="h-3.5 w-3.5 shrink-0" /> Failure Details
              </p>

              {/* Severity */}
              <div>
                <label className="block text-xs font-medium text-red-700 mb-1.5">
                  Failure Severity <span className="text-red-500">*</span>
                </label>
                <select
                  value={failSeverity}
                  onChange={(e) => setFailSeverity(e.target.value as TestCaseSeverity)}
                  className="w-full px-3 py-2 text-sm border border-red-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-400"
                >
                  {SEVERITY_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>

              {/* Steps to reproduce */}
              <div>
                <label className="block text-xs font-medium text-red-700 mb-1.5">
                  Steps to Reproduce
                </label>
                <textarea
                  rows={4}
                  value={stepsToRepro}
                  onChange={(e) => setStepsToRepro(e.target.value)}
                  placeholder={"1. Navigate to…\n2. Click…\n3. Observe…"}
                  className={clsx(inputCls, 'border-red-300 focus:ring-red-400 placeholder:text-red-300 font-mono text-xs')}
                />
              </div>

              {/* Screenshot */}
              <div>
                <p className="text-xs font-medium text-red-700 mb-1.5">Screenshot (optional)</p>
                {screenshot ? (
                  <div className="relative rounded-lg overflow-hidden border border-red-200">
                    <img src={screenshot} alt="Failure screenshot" className="w-full max-h-32 object-contain bg-slate-50" />
                    <button
                      type="button"
                      onClick={() => { setScreenshot(''); setScreenshotName('') }}
                      className="absolute top-1 right-1 flex items-center justify-center w-5 h-5 rounded-full bg-slate-900/60 text-white"
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-red-300 rounded-lg cursor-pointer hover:bg-red-100/40 transition-colors">
                    <Upload className="h-4 w-4 text-red-400" aria-hidden="true" />
                    <span className="text-xs text-red-500">{screenshotName || 'Upload screenshot…'}</span>
                    <input type="file" accept="image/*" onChange={handleScreenshot} className="sr-only" />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label htmlFor="exec-notes" className="block text-xs font-medium text-slate-600 mb-1.5">
              Notes
            </label>
            <textarea
              id="exec-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional observations, environment details, workarounds…"
              className={clsx(inputCls, 'placeholder:text-slate-400')}
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
        {!actualResult.trim() && (
          <p className="text-[11px] text-amber-600 mb-2 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 shrink-0" /> Actual Result is required before saving.
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} className="flex-1 justify-center">Cancel</Button>
          <Button
            size="sm"
            icon={<Save />}
            disabled={!actualResult.trim()}
            onClick={handleSave}
            className="flex-1 justify-center"
          >
            Save Result
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function TestExecution() {
  const { cases, updateTestCase }      = useTestCasesStore()
  const { results, upsertResult } = useExecutionStore()

  const [activeId, setActiveId]           = useState<string | null>(null)
  const [statusFilter, setStatusFilter]   = useState<TestCaseStatus | 'all'>('all')
  const [search, setSearch]               = useState('')

  // ── Derived stats ─────────────────────────────────────────────────────────
  const pass    = cases.filter((c) => c.status === 'pass').length
  const fail    = cases.filter((c) => c.status === 'fail').length
  const blocked = cases.filter((c) => c.status === 'blocked').length
  const notRun  = cases.filter((c) => c.status === 'not-run').length
  const executed = pass + fail + blocked
  const passRate = executed > 0 ? Math.round((pass / executed) * 100) : 0

  // ── Filtered list ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let r = cases
    if (statusFilter !== 'all') r = r.filter((c) => c.status === statusFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      r = r.filter((c) =>
        c.title.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.featureName.toLowerCase().includes(q),
      )
    }
    return r
  }, [cases, statusFilter, search])

  const activeCase = cases.find((c) => c.id === activeId) ?? null
  const activeResult = activeCase ? (results.find((r) => r.testCaseId === activeCase.id) ?? null) : null

  // ── Handlers ─────────────────────────────────────────────────────────────
  function handleSaveResult(partial: Partial<ExecutionResult> & { testCaseId: string }) {
    const tc = cases.find((c) => c.id === partial.testCaseId)
    if (!tc) return

    const resultId = nextResultId(tc.id)
    const result: ExecutionResult = {
      id:               resultId,
      runId:            'manual',
      testCaseId:       tc.id,
      testCaseTitle:    tc.title,
      featureName:      tc.featureName,
      priority:         tc.priority,
      actualResult:     partial.actualResult ?? '',
      status:           partial.status ?? 'not-run',
      tester:           partial.tester ?? '',
      executedAt:       partial.executedAt ?? new Date().toISOString(),
      failSeverity:     partial.failSeverity ?? 'n/a',
      stepsToReproduce: partial.stepsToReproduce ?? '',
      notes:            partial.notes ?? '',
      screenshotDataUrl: partial.screenshotDataUrl ?? '',
      stepResults:      {},
    }

    upsertResult(result)

    // Update the TestCase status so it's reflected everywhere
    updateTestCase({
      ...tc,
      status:       partial.status ?? tc.status,
      actualResult: partial.actualResult ?? tc.actualResult,
      severity:     partial.failSeverity ?? tc.severity,
      notes:        partial.notes ?? tc.notes,
      updatedAt:    new Date().toISOString(),
    })
  }

  const TAB_STATUSES = ['all', 'not-run', 'pass', 'fail', 'blocked', 'retest'] as const

  // ── Empty state ───────────────────────────────────────────────────────────
  if (cases.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Test Execution"
          subtitle="Execute test cases and record results manually"
        />
        <Card padding="none">
          <EmptyState
            icon={<PlayCircle />}
            title="No test cases to execute"
            description="Create test cases first, then return here to execute them and record results."
            action={
              <Link to="/test-cases">
                <Button icon={<ClipboardList />} size="sm" variant="secondary">
                  Go to Test Cases
                </Button>
              </Link>
            }
            size="lg"
          />
        </Card>
      </div>
    )
  }

  // ── Main render ───────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      <PageHeader
        title="Test Execution"
        subtitle={`${cases.length} test case${cases.length !== 1 ? 's' : ''} · ${notRun} not run`}
        breadcrumb={[{ label: 'Test Cases', href: '/test-cases' }, { label: 'Execution' }]}
      />

      {/* ── Stats strip ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Not Run',   value: notRun,   color: 'border-l-slate-400'   },
          { label: 'Pass',      value: pass,     color: 'border-l-emerald-500' },
          { label: 'Fail',      value: fail,     color: 'border-l-red-500'     },
          { label: 'Pass Rate', value: executed > 0 ? `${passRate}%` : '—', color: 'border-l-brand-500' },
        ].map((s) => (
          <Card key={s.label} padding="sm" className={`border-l-4 ${s.color}`}>
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* ── Progress bar ────────────────────────────────────────────────────── */}
      {cases.length > 0 && (
        <Card padding="md">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-slate-700">Execution Progress</p>
            <p className="text-xs text-slate-500">{executed}/{cases.length} executed</p>
          </div>
          <div className="flex rounded-full overflow-hidden h-2.5 bg-slate-100">
            <div className="bg-emerald-500" style={{ width: `${(pass    / cases.length) * 100}%` }} />
            <div className="bg-red-500"     style={{ width: `${(fail    / cases.length) * 100}%` }} />
            <div className="bg-amber-400"   style={{ width: `${(blocked / cases.length) * 100}%` }} />
          </div>
        </Card>
      )}

      {/* ── Main area: table + execution panel ──────────────────────────────── */}
      <div className={clsx('flex gap-5 items-start', activeCase && 'xl:items-start')}>
        <div className={clsx('flex-1 min-w-0', activeCase && 'hidden xl:block')}>

          {/* Toolbar */}
          <div className="flex gap-2 mb-3">
            <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition-colors">
              <BarChart3 className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search test cases…"
                className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="text-slate-300 hover:text-slate-500">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Status tab bar */}
          <div className="flex gap-0 border-b border-slate-200 overflow-x-auto mb-0">
            {TAB_STATUSES.map((s) => {
              const count = s === 'all' ? cases.length : cases.filter((c) => c.status === s).length
              const cfg = s !== 'all' ? STATUS_CONFIG[s] : null
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={clsx(
                    'px-4 py-2.5 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors',
                    statusFilter === s
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700',
                  )}
                >
                  {s === 'all' ? 'All' : cfg?.label}
                  <span className={clsx('ml-1.5 text-[10px]', statusFilter === s ? 'text-brand-500' : 'text-slate-400')}>{count}</span>
                </button>
              )
            })}
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-b-xl border border-t-0 border-slate-200 bg-white">
            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-slate-400">No test cases match your filters.</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide w-28">ID</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Title / Feature</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide hidden md:table-cell">Priority</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                    <th className="px-4 py-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((tc) => {
                    const stConf  = STATUS_CONFIG[tc.status]
                    const priConf = PRIORITY_CONFIG[tc.priority]
                    const isActive = activeId === tc.id

                    return (
                      <tr
                        key={tc.id}
                        className={clsx(
                          'cursor-pointer transition-colors',
                          isActive ? 'bg-brand-50' : 'hover:bg-slate-50',
                        )}
                        onClick={() => setActiveId(tc.id === activeId ? null : tc.id)}
                      >
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-slate-500">{tc.id}</span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-slate-800 line-clamp-1">{tc.title}</p>
                          <p className="text-[11px] text-slate-400">{tc.featureName}</p>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <Badge variant={priConf.variant} size="sm">{priConf.label}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={stConf.variant} size="sm" dot>{stConf.label}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setActiveId(tc.id === activeId ? null : tc.id) }}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors"
                          >
                            {tc.status === 'not-run' ? (
                              <><PlayCircle className="h-3.5 w-3.5" /> Run</>
                            ) : (
                              <>
                                {isActive
                                  ? <ChevronDown className="h-3.5 w-3.5" />
                                  : <ChevronRight className="h-3.5 w-3.5" />}
                                Edit
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Execution panel */}
        {activeCase && (
          <div className="w-full xl:w-[500px] xl:sticky xl:top-4 shrink-0 rounded-xl overflow-hidden border border-slate-200 shadow-sm max-h-[calc(100vh-120px)] flex flex-col">
            <ExecutionPanel
              tc={activeCase}
              existingResult={activeResult}
              onSave={handleSaveResult}
              onClose={() => setActiveId(null)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

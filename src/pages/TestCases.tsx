import { useState, useMemo, useEffect, useRef, type FormEvent, type ChangeEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ClipboardList,
  Plus,
  Filter,
  Search,
  Download,
  Trash2,
  Copy,
  Pencil,
  X,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Ban,
  Clock,
  RefreshCw,
  ListChecks,
  ArrowRight,
  CheckSquare,
  Square,
  Save,
  Bug,
  Upload,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useTestCasesStore } from '../store/testCasesStore'
import { useScenariosStore } from '../store/scenariosStore'
import { addBugReport, nextBugId } from '../store/bugReportsStore'
import { generateBugReportFromTestCase } from '../services/bugReportService'
import { exportTestCasesCsv, exportTestCasesExcel } from '../services/exportService'
import {
  convertScenariosToTestCases,
  createBlankTestCase,
  duplicateTestCase,
} from '../services/testCaseGenerationService'
import type { TestCase, TestCaseStatus, TestCaseSeverity } from '../types/testCases'
import type { BugReport, BugReportSeverity, BugReportStatus } from '../types/bugReport'
import type { Priority } from '../data/mockData'
import type { FeatureCategory } from '../types/analyzer'
import type { ScenarioCategory } from '../types/scenarios'

// ─── Display config ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<TestCaseStatus, { label: string; variant: BadgeVariant; icon: React.ReactNode }> = {
  'not-run': { label: 'Not Run', variant: 'neutral',  icon: <Clock className="h-3 w-3" /> },
  pass:      { label: 'Pass',    variant: 'success',  icon: <CheckCircle2 className="h-3 w-3" /> },
  fail:      { label: 'Fail',    variant: 'danger',   icon: <XCircle className="h-3 w-3" /> },
  blocked:   { label: 'Blocked', variant: 'warning',  icon: <Ban className="h-3 w-3" /> },
  retest:    { label: 'Retest',  variant: 'info',     icon: <RefreshCw className="h-3 w-3" /> },
}

const PRIORITY_CONFIG: Record<Priority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info'    },
  low:      { label: 'Low',      variant: 'neutral' },
}

const SEVERITY_CONFIG: Record<TestCaseSeverity, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  major:    { label: 'Major',    variant: 'warning' },
  minor:    { label: 'Minor',    variant: 'info'    },
  trivial:  { label: 'Trivial',  variant: 'neutral' },
  'n/a':    { label: 'N/A',      variant: 'neutral' },
}

const TEST_TYPE_LABELS: Record<ScenarioCategory, string> = {
  functional:    'Functional',
  positive:      'Positive',
  negative:      'Negative',
  validation:    'Validation',
  boundary:      'Boundary',
  'edge-case':   'Edge Case',
  ui:            'UI',
  usability:     'Usability',
  compatibility: 'Compatibility',
  security:      'Security',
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

// ─── Bug Report Modal ─────────────────────────────────────────────────────────

interface BugReportModalProps {
  draft: BugReport
  onSave: (r: BugReport) => void
  onClose: () => void
}

function BugReportModal({ draft: initial, onSave, onClose }: BugReportModalProps) {
  const [r, setR] = useState<BugReport>({ ...initial })
  const fileRef   = useRef<HTMLInputElement>(null)

  function field<K extends keyof BugReport>(key: K, value: BugReport[K]) {
    setR((d) => ({ ...d, [key]: value }))
  }

  function handleScreenshot(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => field('screenshotDataUrl', (ev.target?.result as string) ?? '')
    reader.readAsDataURL(file)
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    onSave({ ...r, updatedAt: new Date().toISOString() })
  }

  const inputCls = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors'
  const labelCls = 'block text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5'

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Modal */}
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-50">
              <Bug className="h-4 w-4 text-red-600" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Generate Bug Report</h2>
              <p className="text-xs text-slate-500 mt-0.5">Review and edit all fields before saving</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-4">

            {/* ID + Linked test case (read-only metadata) */}
            <div className="flex gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-800">{r.id}</span>
              {r.linkedTestCaseId && (
                <>
                  <span className="text-slate-300">·</span>
                  <span>Linked to <span className="font-mono">{r.linkedTestCaseId}</span></span>
                </>
              )}
            </div>

            {/* Title */}
            <div>
              <label className={labelCls}>Bug Title *</label>
              <input
                required
                value={r.title}
                onChange={(e) => field('title', e.target.value)}
                placeholder="Concise description of the defect"
                className={inputCls}
              />
            </div>

            {/* Feature + Reporter row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Feature / Module</label>
                <input
                  value={r.featureName}
                  onChange={(e) => field('featureName', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Reporter</label>
                <input
                  value={r.reporter}
                  onChange={(e) => field('reporter', e.target.value)}
                  placeholder="Your name"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Severity + Priority + Status row */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Severity *</label>
                <select
                  required
                  value={r.severity}
                  onChange={(e) => field('severity', e.target.value as BugReportSeverity)}
                  className={inputCls}
                >
                  {(['critical','major','minor','trivial'] as BugReportSeverity[]).map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Priority</label>
                <select
                  value={r.priority}
                  onChange={(e) => field('priority', e.target.value as Priority)}
                  className={inputCls}
                >
                  {(['critical','high','medium','low'] as Priority[]).map((p) => (
                    <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={r.status}
                  onChange={(e) => field('status', e.target.value as BugReportStatus)}
                  className={inputCls}
                >
                  {(['open','in-progress','fixed','retest','closed','reopened'] as BugReportStatus[]).map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1).replace('-', ' ')}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Environment */}
            <div>
              <label className={labelCls}>Environment</label>
              <div className="grid grid-cols-2 gap-2">
                {(['os','browser','appVersion','device'] as const).map((k) => (
                  <input
                    key={k}
                    value={r.environment[k]}
                    onChange={(e) => field('environment', { ...r.environment, [k]: e.target.value })}
                    placeholder={{ os: 'OS (e.g. Windows 11)', browser: 'Browser (e.g. Chrome 120)', appVersion: 'App version', device: 'Device (e.g. Desktop)' }[k]}
                    className={inputCls}
                  />
                ))}
              </div>
            </div>

            {/* Steps to reproduce */}
            <div>
              <label className={labelCls}>Steps to Reproduce *</label>
              <textarea
                required
                rows={5}
                value={r.stepsToReproduce}
                onChange={(e) => field('stepsToReproduce', e.target.value)}
                placeholder="1. Navigate to…&#10;2. Enter…&#10;3. Click…"
                className={`${inputCls} resize-none font-mono text-xs`}
              />
            </div>

            {/* Expected / Actual */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Expected Result</label>
                <textarea
                  rows={3}
                  value={r.expectedResult}
                  onChange={(e) => field('expectedResult', e.target.value)}
                  className={`${inputCls} resize-none`}
                />
              </div>
              <div>
                <label className={labelCls}>Actual Result *</label>
                <textarea
                  required
                  rows={3}
                  value={r.actualResult}
                  onChange={(e) => field('actualResult', e.target.value)}
                  className={`${inputCls} resize-none`}
                />
              </div>
            </div>

            {/* Screenshot */}
            <div>
              <label className={labelCls}>Screenshot (optional)</label>
              {r.screenshotDataUrl ? (
                <div className="relative rounded-lg overflow-hidden border border-slate-200">
                  <img src={r.screenshotDataUrl} alt="Bug screenshot" className="w-full max-h-40 object-contain bg-slate-50" />
                  <button
                    type="button"
                    onClick={() => field('screenshotDataUrl', '')}
                    className="absolute top-2 right-2 flex items-center justify-center w-6 h-6 rounded-full bg-slate-900/60 text-white hover:bg-slate-900/80"
                    aria-label="Remove screenshot"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-slate-200 rounded-lg hover:border-brand-300 hover:bg-brand-50/30 transition-colors group"
                >
                  <Upload className="h-4 w-4 text-slate-300 group-hover:text-brand-400" aria-hidden="true" />
                  <span className="text-xs text-slate-400 group-hover:text-brand-500">Click to upload PNG, JPG, or WebP</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleScreenshot} className="sr-only" aria-label="Upload screenshot" />
            </div>

            {/* Notes */}
            <div>
              <label className={labelCls}>Notes</label>
              <textarea
                rows={2}
                value={r.notes}
                onChange={(e) => field('notes', e.target.value)}
                placeholder="Additional context, workarounds, affected environments…"
                className={`${inputCls} resize-none`}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
            <p className="text-xs text-slate-400">All required fields (*) must be filled before saving.</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
              <Button type="submit" size="sm" icon={<Bug />}>Save Bug Report</Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Detail / edit panel ──────────────────────────────────────────────────────

interface DetailPanelProps {
  tc: TestCase
  mode: 'view' | 'edit'
  onSave: (updated: TestCase) => void
  onClose: () => void
  onGenerateBug: (tc: TestCase) => void
}

function DetailPanel({ tc, mode: initialMode, onSave, onClose, onGenerateBug }: DetailPanelProps) {
  const [mode, setMode]   = useState(initialMode)
  const [draft, setDraft] = useState<TestCase>({ ...tc })

  // Reset draft when the source tc changes (e.g. switching rows)
  useEffect(() => { setDraft({ ...tc }); setMode(initialMode) }, [tc, initialMode])

  function field<K extends keyof TestCase>(key: K, value: TestCase[K]) {
    setDraft((d) => ({ ...d, [key]: value, updatedAt: new Date().toISOString() }))
  }

  function updateStep(idx: number, action: string) {
    const steps = draft.steps.map((s, i) => i === idx ? { ...s, action } : s)
    field('steps', steps)
  }

  function addStep() {
    field('steps', [
      ...draft.steps,
      { stepNumber: draft.steps.length + 1, action: '' },
    ])
  }

  function removeStep(idx: number) {
    const steps = draft.steps
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, stepNumber: i + 1 }))
    field('steps', steps)
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    onSave(draft)
    setMode('view')
  }

  const statusConf   = STATUS_CONFIG[draft.status]
  const priorityConf = PRIORITY_CONFIG[draft.priority]
  const severityConf = SEVERITY_CONFIG[draft.severity]

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 shrink-0">
        <div className="flex-1 min-w-0">
          <span className="font-mono text-[11px] text-slate-400">{tc.id}</span>
          <h2 className="text-sm font-semibold text-slate-800 mt-0.5 leading-snug">{tc.title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {mode === 'view' ? (
            <button
              type="button"
              onClick={() => setMode('edit')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setDraft({ ...tc }); setMode('view') }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
          )}
          {/* Generate Bug Report — only shown for failed / blocked cases */}
          {(tc.status === 'fail' || tc.status === 'blocked') && mode === 'view' && (
            <button
              type="button"
              onClick={() => onGenerateBug(tc)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-200"
            >
              <Bug className="h-3.5 w-3.5" /> File Bug
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
            aria-label="Close detail panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        <form onSubmit={handleSave}>
          <div className="px-5 py-4 space-y-5">

            {/* Status row */}
            <div className="flex flex-wrap gap-2 items-center">
              {mode === 'edit' ? (
                <>
                  <select
                    value={draft.status}
                    onChange={(e) => field('status', e.target.value as TestCaseStatus)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {(Object.keys(STATUS_CONFIG) as TestCaseStatus[]).map((s) => (
                      <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                    ))}
                  </select>
                  <select
                    value={draft.priority}
                    onChange={(e) => field('priority', e.target.value as Priority)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {(['critical','high','medium','low'] as Priority[]).map((p) => (
                      <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>
                    ))}
                  </select>
                  <select
                    value={draft.severity}
                    onChange={(e) => field('severity', e.target.value as TestCaseSeverity)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {(Object.keys(SEVERITY_CONFIG) as TestCaseSeverity[]).map((s) => (
                      <option key={s} value={s}>{SEVERITY_CONFIG[s].label}</option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <Badge variant={statusConf.variant} size="sm" dot>{statusConf.label}</Badge>
                  <Badge variant={priorityConf.variant} size="sm">{priorityConf.label}</Badge>
                  <Badge variant={severityConf.variant} size="sm">{severityConf.label} severity</Badge>
                  <Badge variant="neutral" size="sm">{TEST_TYPE_LABELS[tc.testType]}</Badge>
                  <Badge variant="neutral" size="sm">{FEATURE_CATEGORY_LABELS[tc.featureCategory] ?? tc.featureCategory}</Badge>
                </>
              )}
            </div>

            {/* Title */}
            <Section label="Test Case Title">
              {mode === 'edit' ? (
                <input
                  value={draft.title}
                  onChange={(e) => field('title', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              ) : (
                <p className="text-sm text-slate-800 font-medium">{tc.title}</p>
              )}
            </Section>

            {/* Expected result */}
            <Section label="Expected Result">
              {mode === 'edit' ? (
                <textarea
                  value={draft.expectedResult}
                  onChange={(e) => field('expectedResult', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                />
              ) : (
                <p className="text-sm text-slate-700 leading-relaxed">{tc.expectedResult}</p>
              )}
            </Section>

            {/* Preconditions */}
            <Section label="Preconditions">
              {mode === 'edit' ? (
                <textarea
                  value={draft.preconditions.join('\n')}
                  onChange={(e) => field('preconditions', e.target.value.split('\n'))}
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none font-mono text-xs"
                />
              ) : (
                <ul className="space-y-1">
                  {tc.preconditions.map((p, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                      <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold mt-px">{i + 1}</span>
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {/* Test data */}
            <Section label="Test Data">
              {mode === 'edit' ? (
                <textarea
                  value={draft.testData.join('\n')}
                  onChange={(e) => field('testData', e.target.value.split('\n'))}
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none font-mono text-xs"
                />
              ) : (
                <ul className="space-y-1">
                  {tc.testData.map((d, i) => (
                    <li key={i} className="text-xs text-slate-700 font-mono bg-slate-50 px-2 py-1 rounded border border-slate-200">{d}</li>
                  ))}
                </ul>
              )}
            </Section>

            {/* Steps */}
            <Section label="Test Steps">
              {mode === 'edit' ? (
                <div className="space-y-2">
                  {draft.steps.map((step, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-2">{step.stepNumber}</span>
                      <input
                        value={step.action}
                        onChange={(e) => updateStep(i, e.target.value)}
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                        placeholder={`Step ${step.stepNumber}…`}
                      />
                      <button
                        type="button"
                        onClick={() => removeStep(i)}
                        className="shrink-0 text-slate-300 hover:text-red-500 transition-colors mt-2"
                        aria-label="Remove step"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addStep}
                    className="flex items-center gap-1 text-xs text-brand-600 hover:text-brand-800 mt-1"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add step
                  </button>
                </div>
              ) : (
                <ol className="space-y-1.5">
                  {tc.steps.map((step) => (
                    <li key={step.stepNumber} className="flex items-start gap-2.5 text-xs text-slate-700">
                      <span className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold mt-px">{step.stepNumber}</span>
                      {step.action}
                    </li>
                  ))}
                </ol>
              )}
            </Section>

            {/* Actual result */}
            <Section label="Actual Result">
              {mode === 'edit' ? (
                <textarea
                  value={draft.actualResult}
                  onChange={(e) => field('actualResult', e.target.value)}
                  rows={3}
                  placeholder="Fill in after test execution…"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none placeholder:text-slate-400"
                />
              ) : (
                <p className={clsx('text-sm', draft.actualResult ? 'text-slate-700' : 'text-slate-400 italic')}>
                  {draft.actualResult || 'Not yet executed.'}
                </p>
              )}
            </Section>

            {/* Notes */}
            <Section label="Notes">
              {mode === 'edit' ? (
                <textarea
                  value={draft.notes}
                  onChange={(e) => field('notes', e.target.value)}
                  rows={2}
                  placeholder="Optional notes…"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none placeholder:text-slate-400"
                />
              ) : (
                <p className={clsx('text-sm', draft.notes ? 'text-slate-700' : 'text-slate-400 italic')}>
                  {draft.notes || 'No notes.'}
                </p>
              )}
            </Section>

            {/* Meta */}
            <div className="border-t border-slate-100 pt-3 space-y-1">
              <MetaRow label="Source scenario" value={tc.sourceScenarioId ?? '—'} />
              <MetaRow label="Feature" value={tc.featureName} />
              <MetaRow label="Created" value={new Date(tc.createdAt).toLocaleString()} />
              <MetaRow label="Updated" value={new Date(tc.updatedAt).toLocaleString()} />
            </div>

            {/* Save button */}
            {mode === 'edit' && (
              <div className="pt-2 pb-2">
                <Button type="submit" icon={<Save />} className="w-full justify-center">
                  Save Changes
                </Button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">{label}</p>
      {children}
    </div>
  )
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 text-[11px]">
      <span className="text-slate-400 w-28 shrink-0">{label}</span>
      <span className="text-slate-600 font-mono truncate">{value}</span>
    </div>
  )
}

// ─── Table row ────────────────────────────────────────────────────────────────

interface TableRowProps {
  tc: TestCase
  selected: boolean
  active: boolean
  onToggle: (id: string) => void
  onClick: (id: string) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onStatusChange: (id: string, status: TestCaseStatus) => void
  onGenerateBug: (id: string) => void
}

function TableRow({
  tc, selected, active, onToggle, onClick, onDelete, onDuplicate, onStatusChange, onGenerateBug,
}: TableRowProps) {
  const priorityConf = PRIORITY_CONFIG[tc.priority]

  return (
    <tr
      className={clsx(
        'group transition-colors cursor-pointer',
        active   ? 'bg-brand-50'  : 'hover:bg-slate-50',
        selected ? 'bg-brand-50/50' : '',
      )}
    >
      {/* Checkbox */}
      <td className="pl-4 pr-2 py-3 w-8">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(tc.id) }}
          className="text-slate-300 hover:text-brand-500 transition-colors"
          aria-label={selected ? `Deselect ${tc.id}` : `Select ${tc.id}`}
          aria-pressed={selected}
        >
          {selected
            ? <CheckSquare className="h-4 w-4 text-brand-600" />
            : <Square className="h-4 w-4" />}
        </button>
      </td>

      {/* ID */}
      <td className="px-3 py-3 w-32" onClick={() => onClick(tc.id)}>
        <span className="font-mono text-xs text-slate-500">{tc.id}</span>
      </td>

      {/* Title */}
      <td className="px-3 py-3 min-w-[260px]" onClick={() => onClick(tc.id)}>
        <p className="text-sm font-medium text-slate-800 line-clamp-2 leading-snug">{tc.title}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{tc.featureName}</p>
      </td>

      {/* Type */}
      <td className="px-3 py-3 hidden md:table-cell" onClick={() => onClick(tc.id)}>
        <Badge variant="neutral" size="sm">{TEST_TYPE_LABELS[tc.testType]}</Badge>
      </td>

      {/* Priority */}
      <td className="px-3 py-3 hidden lg:table-cell" onClick={() => onClick(tc.id)}>
        <Badge variant={priorityConf.variant} size="sm">{priorityConf.label}</Badge>
      </td>

      {/* Status — inline select */}
      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
        <select
          value={tc.status}
          onChange={(e) => onStatusChange(tc.id, e.target.value as TestCaseStatus)}
          className={clsx(
            'px-2 py-1 text-xs rounded-full border font-medium cursor-pointer',
            'focus:outline-none focus:ring-2 focus:ring-brand-500',
            tc.status === 'pass'    && 'bg-emerald-50  text-emerald-700 border-emerald-200',
            tc.status === 'fail'    && 'bg-red-50      text-red-700     border-red-200',
            tc.status === 'blocked' && 'bg-amber-50    text-amber-700   border-amber-200',
            tc.status === 'retest'  && 'bg-sky-50      text-sky-700     border-sky-200',
            tc.status === 'not-run' && 'bg-slate-100   text-slate-600   border-slate-200',
          )}
        >
          {(Object.keys(STATUS_CONFIG) as TestCaseStatus[]).map((s) => (
            <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
          ))}
        </select>
      </td>

      {/* Actions */}
      <td className="px-3 py-3 w-24">
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onClick(tc.id) }}
            className="p-1 text-slate-400 hover:text-brand-600 transition-colors rounded"
            aria-label="View details"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          {(tc.status === 'fail' || tc.status === 'blocked') && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onGenerateBug(tc.id) }}
              className="p-1 text-red-400 hover:text-red-600 transition-colors rounded"
              aria-label="Generate bug report"
              title="Generate Bug Report"
            >
              <Bug className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDuplicate(tc.id) }}
            className="p-1 text-slate-400 hover:text-slate-600 transition-colors rounded"
            aria-label="Duplicate"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete(tc.id) }}
            className="p-1 text-slate-400 hover:text-red-600 transition-colors rounded"
            aria-label="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  )
}

// ─── Filter types ─────────────────────────────────────────────────────────────

type StatusFilter   = TestCaseStatus | 'all'
type PriorityFilter = Priority | 'all'
type FeatureFilter  = string | 'all'

// ─── Main page ────────────────────────────────────────────────────────────────

export function TestCases() {
  const location = useLocation()
  const navigate  = useNavigate()
  const {
    cases,
    addTestCases: addCases,
    updateTestCase,
    deleteTestCases,
    insertTestCase,
  } = useTestCasesStore()
  const { snapshot: scenariosSnap } = useScenariosStore()

  // ── Bug Report Modal ──────────────────────────────────────────────────────
  const [bugDraft, setBugDraft] = useState<BugReport | null>(null)

  function handleGenerateBug(tcOrId: TestCase | string) {
    const tc = typeof tcOrId === 'string' ? cases.find((c) => c.id === tcOrId) : tcOrId
    if (!tc) return
    try {
      const draft = generateBugReportFromTestCase(tc, nextBugId())
      setBugDraft(draft)
    } catch {
      // Should never happen — the button is only shown for fail/blocked cases
    }
  }

  function handleSaveBugReport(report: BugReport) {
    addBugReport(report)
    setBugDraft(null)
    setToast('Bug report saved. View it in Bug Reports.')
    // Allow navigating to the bug reports page
    setTimeout(() => navigate('/bugs'), 2000)
  }

  // ── Conversion toast ──────────────────────────────────────────────────────
  const [toast, setToast]           = useState<string | null>(null)
  const [showExportMenu, setShowExportMenu] = useState(false)

  useEffect(() => {
    const state = location.state as { convertedCount?: number; fromScenarios?: boolean } | null
    if (state?.fromScenarios && state.convertedCount) {
      setToast(`${state.convertedCount} test case${state.convertedCount !== 1 ? 's' : ''} converted from scenarios.`)
      window.history.replaceState({}, '')
      const t = setTimeout(() => setToast(null), 4000)
      return () => clearTimeout(t)
    }
  }, [location.state])

  // ── Selection ─────────────────────────────────────────────────────────────
  const [selected, setSelected]   = useState<Set<string>>(new Set())
  const [activeId, setActiveId]   = useState<string | null>(null)
  const [detailMode, setDetailMode] = useState<'view' | 'edit'>('view')

  function toggleSelect(id: string) {
    setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  function openDetail(id: string, mode: 'view' | 'edit' = 'view') {
    setActiveId(id)
    setDetailMode(mode)
  }

  // ── Filters ───────────────────────────────────────────────────────────────
  const [search,          setSearch]          = useState('')
  const [statusFilter,    setStatusFilter]    = useState<StatusFilter>('all')
  const [priorityFilter,  setPriorityFilter]  = useState<PriorityFilter>('all')
  const [featureFilter,   setFeatureFilter]   = useState<FeatureFilter>('all')
  const [showFilters,     setShowFilters]     = useState(false)
  const [activeTabStatus, setActiveTabStatus] = useState<StatusFilter>('all')

  const uniqueFeatures = useMemo(
    () => Array.from(new Map(cases.map((c) => [c.featureId, c.featureName])).entries())
      .map(([id, name]) => ({ id, name })),
    [cases],
  )

  const filtered = useMemo(() => {
    let r = cases
    const eff = activeTabStatus !== 'all' ? activeTabStatus : statusFilter
    if (eff !== 'all')            r = r.filter((c) => c.status === eff)
    if (priorityFilter !== 'all') r = r.filter((c) => c.priority === priorityFilter)
    if (featureFilter  !== 'all') r = r.filter((c) => c.featureId === featureFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      r = r.filter((c) =>
        c.title.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.featureName.toLowerCase().includes(q) ||
        c.expectedResult.toLowerCase().includes(q),
      )
    }
    return r
  }, [cases, statusFilter, priorityFilter, featureFilter, search, activeTabStatus])

  const filteredIds     = new Set(filtered.map((c) => c.id))
  const selectedVisible = [...selected].filter((id) => filteredIds.has(id))
  const activeCase      = cases.find((c) => c.id === activeId) ?? null
  const hasFilters      = statusFilter !== 'all' || priorityFilter !== 'all' || featureFilter !== 'all' || search.trim().length > 0

  // Stats
  const statCounts = {
    total:   cases.length,
    pass:    cases.filter((c) => c.status === 'pass').length,
    fail:    cases.filter((c) => c.status === 'fail').length,
    blocked: cases.filter((c) => c.status === 'blocked').length,
    notRun:  cases.filter((c) => c.status === 'not-run').length,
  }

  // ── Actions ───────────────────────────────────────────────────────────────
  function handleStatusChange(id: string, status: TestCaseStatus) {
    const tc = cases.find((c) => c.id === id)
    if (!tc) return
    updateTestCase({ ...tc, status, updatedAt: new Date().toISOString() })
  }

  function handleDelete(id: string) {
    deleteTestCases([id])
    if (activeId === id) setActiveId(null)
  }

  function handleDeleteSelected() {
    deleteTestCases(selectedVisible)
    setSelected(new Set())
    if (activeId && selectedVisible.includes(activeId)) setActiveId(null)
  }

  function handleDuplicate(id: string) {
    const tc = cases.find((c) => c.id === id)
    if (!tc) return
    const dup = duplicateTestCase(tc, cases.length)
    insertTestCase(dup)
  }

  function handleSave(updated: TestCase) {
    updateTestCase(updated)
  }

  function handleNewTestCase() {
    const blank = createBlankTestCase('General', 'other', cases.length)
    addCases([blank])
    openDetail(blank.id, 'edit')
  }

  function handleGenerateFromScenarios() {
    if (!scenariosSnap) return
    const unconverted = scenariosSnap.scenarios.filter((s) => !s.convertedToTestCase)
    if (unconverted.length === 0) return
    const newCases = convertScenariosToTestCases(unconverted, cases.length)
    addCases(newCases)
    setToast(`${newCases.length} test case${newCases.length !== 1 ? 's' : ''} generated from scenarios.`)
  }

  // ── Tab bar statuses ──────────────────────────────────────────────────────
  const TAB_STATUSES: StatusFilter[] = ['all', 'not-run', 'pass', 'fail', 'blocked', 'retest']

  // ── Empty state ───────────────────────────────────────────────────────────
  if (cases.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Test Cases"
          subtitle="Detailed, step-by-step test cases for your application"
          actions={
            <Button icon={<Plus />} size="sm" onClick={handleNewTestCase}>
              New Test Case
            </Button>
          }
        />
        <Card padding="none">
          <EmptyState
            icon={<ClipboardList />}
            title="No test cases yet"
            description="Create test cases manually or convert scenarios from the Test Scenarios page."
            action={
              <div className="flex flex-col sm:flex-row gap-2 items-center">
                {scenariosSnap && scenariosSnap.scenarios.some((s) => !s.convertedToTestCase) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ListChecks />}
                    onClick={handleGenerateFromScenarios}
                  >
                    Generate from Scenarios
                  </Button>
                )}
                <Link to="/scenarios">
                  <Button variant="secondary" size="sm" icon={<ArrowRight />} iconPosition="right">
                    Go to Test Scenarios
                  </Button>
                </Link>
                <Button size="sm" icon={<Plus />} onClick={handleNewTestCase}>
                  New Test Case
                </Button>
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
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <p className="text-sm text-emerald-800">{toast}</p>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-400 hover:text-emerald-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <PageHeader
        title="Test Cases"
        subtitle={`${statCounts.total} test case${statCounts.total !== 1 ? 's' : ''}`}
        breadcrumb={[
          { label: 'Test Scenarios', href: '/scenarios' },
          { label: 'Test Cases' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {selectedVisible.length > 0 && (
              <Button variant="danger" size="sm" icon={<Trash2 />} onClick={handleDeleteSelected}>
                Delete ({selectedVisible.length})
              </Button>
            )}
            {scenariosSnap?.scenarios.some((s) => !s.convertedToTestCase) && (
              <Button variant="secondary" size="sm" icon={<ListChecks />} onClick={handleGenerateFromScenarios}>
                Generate from Scenarios
              </Button>
            )}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                icon={<Download />}
                disabled={cases.length === 0}
                onClick={() => setShowExportMenu((v) => !v)}
              >
                Export
              </Button>
              {showExportMenu && cases.length > 0 && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} aria-hidden="true" />
                  <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-xl z-20">
                    <button
                      type="button"
                      onClick={() => { exportTestCasesCsv(cases); setShowExportMenu(false) }}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors rounded-t-lg flex items-center gap-2"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-400" /> Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => { exportTestCasesExcel(cases); setShowExportMenu(false) }}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors rounded-b-lg flex items-center gap-2"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-400" /> Export Excel (.xls)
                    </button>
                  </div>
                </>
              )}
            </div>
            <Button size="sm" icon={<Plus />} onClick={handleNewTestCase}>
              New Test Case
            </Button>
          </div>
        }
      />

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total',   value: statCounts.total,   color: 'border-l-brand-500'   },
          { label: 'Pass',    value: statCounts.pass,    color: 'border-l-emerald-500' },
          { label: 'Fail',    value: statCounts.fail,    color: 'border-l-red-500'     },
          { label: 'Blocked', value: statCounts.blocked, color: 'border-l-amber-500'   },
          { label: 'Not Run', value: statCounts.notRun,  color: 'border-l-slate-400'   },
        ].map((s) => (
          <Card key={s.label} padding="sm" className={`border-l-4 ${s.color}`}>
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition-colors">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search test cases…"
            className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
          />
          {search && <button type="button" onClick={() => setSearch('')} className="text-slate-300 hover:text-slate-500"><X className="h-3.5 w-3.5" /></button>}
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<Filter />}
          onClick={() => setShowFilters((v) => !v)}
          className={hasFilters ? 'border-brand-400 text-brand-600' : ''}
        >
          Filters
          {hasFilters && <span className="ml-1.5 w-2 h-2 rounded-full bg-brand-500 shrink-0" />}
        </Button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <Card padding="md">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Priority</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'critical', 'high', 'medium', 'low'] as const).map((p) => (
                  <button key={p} type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      priorityFilter === p ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                  >
                    {p === 'all' ? 'All' : PRIORITY_CONFIG[p].label}
                    {p !== 'all' && <span className="ml-1 text-[10px] opacity-70">({cases.filter(c => c.priority === p).length})</span>}
                  </button>
                ))}
              </div>
            </div>
            {uniqueFeatures.length > 1 && (
              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">Feature</p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setFeatureFilter('all')}
                    className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      featureFilter === 'all' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                  >All Features</button>
                  {uniqueFeatures.map((f) => (
                    <button key={f.id} type="button" onClick={() => setFeatureFilter(f.id)}
                      className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                        featureFilter === f.id ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                    >
                      {f.name}
                      <span className="ml-1 text-[10px] opacity-70">({cases.filter(c => c.featureId === f.id).length})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {hasFilters && (
            <button type="button"
              onClick={() => { setPriorityFilter('all'); setFeatureFilter('all'); setSearch('') }}
              className="mt-3 text-xs text-brand-600 hover:text-brand-800 font-medium"
            >Clear all filters</button>
          )}
        </Card>
      )}

      {/* Main content + detail panel side-by-side */}
      <div className={clsx('flex gap-5', activeCase && 'items-start')}>

        {/* Table */}
        <div className={clsx('flex-1 min-w-0', activeCase && 'hidden xl:block')}>

          {/* Status tabs */}
          <div className="flex gap-0 border-b border-slate-200 mb-0 overflow-x-auto">
            {TAB_STATUSES.map((s) => {
              const count = s === 'all' ? cases.length : cases.filter((c) => c.status === s).length
              return (
                <button key={s} type="button"
                  onClick={() => { setActiveTabStatus(s); setStatusFilter('all') }}
                  className={clsx(
                    'px-4 py-2.5 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors',
                    activeTabStatus === s
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700',
                  )}
                >
                  {s === 'all' ? 'All' : STATUS_CONFIG[s as TestCaseStatus].label}
                  <span className={clsx('ml-1.5 text-[10px]', activeTabStatus === s ? 'text-brand-500' : 'text-slate-400')}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Select-all row */}
          {filtered.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <button type="button"
                  onClick={() => selectedVisible.length === filtered.length
                    ? setSelected(new Set())
                    : setSelected(new Set(filtered.map((c) => c.id)))}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 transition-colors"
                >
                  {selectedVisible.length === filtered.length && filtered.length > 0
                    ? <CheckSquare className="h-4 w-4 text-brand-600" />
                    : <Square className="h-4 w-4" />}
                  {selectedVisible.length > 0 ? `${selectedVisible.length} selected` : 'Select all'}
                </button>
              </div>
              <p className="text-xs text-slate-400">{filtered.length} case{filtered.length !== 1 ? 's' : ''}</p>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-b-xl border border-t-0 border-slate-200 bg-white">
            {filtered.length === 0 ? (
              <EmptyState
                icon={<Search />}
                title="No test cases match"
                description="Try adjusting your search or filters."
                action={<Button variant="secondary" size="sm" onClick={() => { setSearch(''); setActiveTabStatus('all'); setPriorityFilter('all'); setFeatureFilter('all') }}>Clear filters</Button>}
                size="sm"
              />
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="pl-4 pr-2 py-3 w-8" />
                    <th className="px-3 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide w-32">ID</th>
                    <th className="px-3 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Title / Feature</th>
                    <th className="px-3 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide hidden md:table-cell">Type</th>
                    <th className="px-3 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide hidden lg:table-cell">Priority</th>
                    <th className="px-3 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                    <th className="px-3 py-3 w-20" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((tc) => (
                    <TableRow
                      key={tc.id}
                      tc={tc}
                      selected={selected.has(tc.id)}
                      active={activeId === tc.id}
                      onToggle={toggleSelect}
                      onClick={(id) => openDetail(id, 'view')}
                      onDelete={handleDelete}
                      onDuplicate={handleDuplicate}
                      onStatusChange={handleStatusChange}
                      onGenerateBug={handleGenerateBug}
                    />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Detail panel */}
        {activeCase && (
          <div className="w-full xl:w-[480px] xl:sticky xl:top-4 shrink-0 rounded-xl overflow-hidden border border-slate-200 shadow-sm max-h-[calc(100vh-120px)] flex flex-col">
            <DetailPanel
              tc={activeCase}
              mode={detailMode}
              onSave={handleSave}
              onClose={() => setActiveId(null)}
              onGenerateBug={handleGenerateBug}
            />
          </div>
        )}
      </div>

      {/* Bulk delete bar */}
      {selectedVisible.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 shadow-xl flex items-center justify-between gap-4">
            <span className="text-sm font-medium">
              {selectedVisible.length} test case{selectedVisible.length !== 1 ? 's' : ''} selected
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSelected(new Set())}
                className="text-xs text-slate-400 hover:text-white transition-colors">Clear</button>
              <Button size="sm" variant="danger" icon={<Trash2 />} onClick={handleDeleteSelected}>
                Delete selected
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bug Report Modal */}
      {bugDraft && (
        <BugReportModal
          draft={bugDraft}
          onSave={handleSaveBugReport}
          onClose={() => setBugDraft(null)}
        />
      )}
    </div>
  )
}

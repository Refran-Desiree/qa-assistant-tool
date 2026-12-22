import { useState, useMemo, useRef, type FormEvent, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Bug,
  Plus,
  Filter,
  Search,
  Trash2,
  Pencil,
  X,
  ChevronRight,
  CheckSquare,
  Square,
  Save,
  Upload,
  ExternalLink,
  ArrowUpDown,
  ClipboardList,
  Download,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge, EmptyState } from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useBugReportsStore } from '../store/bugReportsStore'
import { createBlankBugReport } from '../services/bugReportService'
import { exportBugReportsCsv, exportBugReportsExcel } from '../services/exportService'
import type { BugReport, BugReportStatus, BugReportSeverity, BugEnvironment } from '../types/bugReport'
import type { Priority } from '../data/mockData'

// ─── Display config ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<BugReportStatus, { label: string; variant: BadgeVariant }> = {
  'open':        { label: 'Open',        variant: 'danger'  },
  'in-progress': { label: 'In Progress', variant: 'info'    },
  'fixed':       { label: 'Fixed',       variant: 'success' },
  'retest':      { label: 'Retest',      variant: 'warning' },
  'closed':      { label: 'Closed',      variant: 'neutral' },
  'reopened':    { label: 'Reopened',    variant: 'purple'  },
}

const SEVERITY_CONFIG: Record<BugReportSeverity, { label: string; variant: BadgeVariant; color: string }> = {
  critical: { label: 'Critical', variant: 'danger',  color: 'border-l-red-600'    },
  major:    { label: 'Major',    variant: 'warning',  color: 'border-l-orange-500' },
  minor:    { label: 'Minor',    variant: 'info',     color: 'border-l-amber-500'  },
  trivial:  { label: 'Trivial',  variant: 'neutral',  color: 'border-l-slate-400'  },
}

const PRIORITY_CONFIG: Record<Priority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info'    },
  low:      { label: 'Low',      variant: 'neutral' },
}

const STATUS_TABS: (BugReportStatus | 'all')[] = ['all', 'open', 'in-progress', 'retest', 'fixed', 'closed', 'reopened']

// ─── Edit / View modal ────────────────────────────────────────────────────────

interface BugEditModalProps {
  report: BugReport
  mode: 'view' | 'edit'
  onSave: (r: BugReport) => void
  onClose: () => void
  onEdit: () => void
}

function BugEditModal({ report, mode, onSave, onClose, onEdit }: BugEditModalProps) {
  const [draft, setDraft] = useState<BugReport>({ ...report })
  const fileRef = useRef<HTMLInputElement>(null)

  function field<K extends keyof BugReport>(key: K, value: BugReport[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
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
    onSave(draft)
  }

  const inputCls = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors bg-white'
  const readCls  = 'text-sm text-slate-700 leading-relaxed'
  const labelCls = 'block text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5'

  const statusConf   = STATUS_CONFIG[report.status]
  const severityConf = SEVERITY_CONFIG[report.severity]
  const priorityConf = PRIORITY_CONFIG[report.priority]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-50 shrink-0 mt-0.5">
              <Bug className="h-4 w-4 text-red-600" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs text-slate-400">{report.id}</span>
                <Badge variant={statusConf.variant} size="sm">{statusConf.label}</Badge>
                <Badge variant={severityConf.variant} size="sm">{severityConf.label}</Badge>
                <Badge variant={priorityConf.variant} size="sm">{priorityConf.label}</Badge>
              </div>
              <h2 className="text-sm font-bold text-slate-900 mt-1 leading-snug">{report.title}</h2>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {mode === 'view'
              ? <button type="button" onClick={onEdit} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"><Pencil className="h-3.5 w-3.5" /> Edit</button>
              : <button type="button" onClick={() => { setDraft({ ...report }); onClose() }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors">Cancel</button>
            }
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors" aria-label="Close"><X className="h-4 w-4" /></button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          <form onSubmit={handleSave}>
            <div className="px-6 py-5 space-y-5">

              {/* Status row (edit mode) */}
              {mode === 'edit' && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Status</label>
                    <select value={draft.status} onChange={(e) => field('status', e.target.value as BugReportStatus)} className={inputCls}>
                      {(Object.keys(STATUS_CONFIG) as BugReportStatus[]).map((s) => (
                        <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Severity</label>
                    <select value={draft.severity} onChange={(e) => field('severity', e.target.value as BugReportSeverity)} className={inputCls}>
                      {(['critical','major','minor','trivial'] as BugReportSeverity[]).map((s) => (
                        <option key={s} value={s}>{SEVERITY_CONFIG[s].label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Priority</label>
                    <select value={draft.priority} onChange={(e) => field('priority', e.target.value as Priority)} className={inputCls}>
                      {(['critical','high','medium','low'] as Priority[]).map((p) => (
                        <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Title */}
              <BugField label="Bug Title" edit={mode === 'edit'}>
                {mode === 'edit'
                  ? <input required value={draft.title} onChange={(e) => field('title', e.target.value)} className={inputCls} />
                  : <p className="text-sm font-semibold text-slate-800">{report.title}</p>}
              </BugField>

              {/* Feature + Reporter */}
              <div className="grid grid-cols-2 gap-4">
                <BugField label="Feature / Module" edit={mode === 'edit'}>
                  {mode === 'edit'
                    ? <input value={draft.featureName} onChange={(e) => field('featureName', e.target.value)} className={inputCls} />
                    : <p className={readCls}>{report.featureName || '—'}</p>}
                </BugField>
                <BugField label="Reporter" edit={mode === 'edit'}>
                  {mode === 'edit'
                    ? <input value={draft.reporter} onChange={(e) => field('reporter', e.target.value)} placeholder="Your name" className={inputCls} />
                    : <p className={readCls}>{report.reporter || '—'}</p>}
                </BugField>
              </div>

              {/* Linked test case */}
              {report.linkedTestCaseId && (
                <BugField label="Linked Test Case" edit={false}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{report.linkedTestCaseId}</span>
                    <Link to="/test-cases" className="text-brand-600 hover:underline text-xs flex items-center gap-1">
                      View <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {report.linkedTestCaseTitle && <p className="text-xs text-slate-500 mt-0.5 italic">{report.linkedTestCaseTitle}</p>}
                </BugField>
              )}

              {/* Environment */}
              <BugField label="Environment" edit={mode === 'edit'}>
                {mode === 'edit' ? (
                  <div className="grid grid-cols-2 gap-2">
                    {(['os','browser','appVersion','device'] as const).map((k) => (
                      <input key={k} value={draft.environment[k]} onChange={(e) => field('environment', { ...draft.environment, [k]: e.target.value })}
                        placeholder={{ os:'OS', browser:'Browser', appVersion:'App version', device:'Device' }[k]} className={inputCls} />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(['os','browser','appVersion','device'] as (keyof BugEnvironment)[])
                      .filter((k) => report.environment[k])
                      .map((k) => (
                        <span key={k} className="inline-flex px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-xs text-slate-600 font-mono">
                          {report.environment[k]}
                        </span>
                      ))}
                  </div>
                )}
              </BugField>

              {/* Steps to reproduce */}
              <BugField label="Steps to Reproduce" edit={mode === 'edit'}>
                {mode === 'edit'
                  ? <textarea required rows={5} value={draft.stepsToReproduce} onChange={(e) => field('stepsToReproduce', e.target.value)} className={`${inputCls} resize-none font-mono text-xs`} />
                  : <pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 leading-relaxed">{report.stepsToReproduce || '—'}</pre>}
              </BugField>

              {/* Expected / Actual */}
              <div className="grid grid-cols-2 gap-4">
                <BugField label="Expected Result" edit={mode === 'edit'}>
                  {mode === 'edit'
                    ? <textarea rows={3} value={draft.expectedResult} onChange={(e) => field('expectedResult', e.target.value)} className={`${inputCls} resize-none`} />
                    : <p className={readCls}>{report.expectedResult || '—'}</p>}
                </BugField>
                <BugField label="Actual Result" edit={mode === 'edit'}>
                  {mode === 'edit'
                    ? <textarea required rows={3} value={draft.actualResult} onChange={(e) => field('actualResult', e.target.value)} className={`${inputCls} resize-none`} />
                    : <p className={`${readCls} text-red-700`}>{report.actualResult || '—'}</p>}
                </BugField>
              </div>

              {/* Screenshot */}
              <BugField label="Screenshot" edit={mode === 'edit'}>
                {report.screenshotDataUrl ? (
                  <div className="relative rounded-lg overflow-hidden border border-slate-200">
                    <img src={report.screenshotDataUrl} alt="Bug screenshot" className="w-full max-h-48 object-contain bg-slate-50" />
                    {mode === 'edit' && (
                      <button type="button" onClick={() => field('screenshotDataUrl', '')}
                        className="absolute top-2 right-2 flex items-center justify-center w-6 h-6 rounded-full bg-slate-900/60 text-white hover:bg-slate-900/80" aria-label="Remove">
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ) : mode === 'edit' ? (
                  <button type="button" onClick={() => fileRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-slate-200 rounded-lg hover:border-brand-300 hover:bg-brand-50/30 transition-colors group">
                    <Upload className="h-4 w-4 text-slate-300 group-hover:text-brand-400" aria-hidden="true" />
                    <span className="text-xs text-slate-400 group-hover:text-brand-500">Click to upload screenshot</span>
                  </button>
                ) : (
                  <p className="text-sm text-slate-400 italic">No screenshot attached.</p>
                )}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleScreenshot} className="sr-only" aria-label="Upload screenshot" />
              </BugField>

              {/* Notes */}
              <BugField label="Notes" edit={mode === 'edit'}>
                {mode === 'edit'
                  ? <textarea rows={2} value={draft.notes} onChange={(e) => field('notes', e.target.value)} placeholder="Additional context…" className={`${inputCls} resize-none`} />
                  : <p className={clsx(readCls, !report.notes && 'text-slate-400 italic')}>{report.notes || 'No notes.'}</p>}
              </BugField>

              {/* Meta */}
              <div className="border-t border-slate-100 pt-3 space-y-1 text-[11px]">
                <MetaRow label="Filed"   value={new Date(report.createdAt).toLocaleString()} />
                <MetaRow label="Updated" value={new Date(report.updatedAt).toLocaleString()} />
              </div>
            </div>

            {/* Footer */}
            {mode === 'edit' && (
              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
                <Button type="button" variant="secondary" size="sm" onClick={() => { setDraft({ ...report }); onClose() }}>Cancel</Button>
                <Button type="submit" size="sm" icon={<Save />}>Save Changes</Button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}

function BugField({ label, children, edit }: { label: string; children: React.ReactNode; edit: boolean }) {
  return (
    <div>
      <p className={clsx('text-[11px] font-semibold uppercase tracking-wide mb-1.5', edit ? 'text-slate-500' : 'text-slate-400')}>
        {label}
      </p>
      {children}
    </div>
  )
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-slate-400 w-16 shrink-0">{label}</span>
      <span className="text-slate-600 font-mono">{value}</span>
    </div>
  )
}

// ─── Sort config ──────────────────────────────────────────────────────────────

type SortField = 'createdAt' | 'severity' | 'priority' | 'status' | 'featureName'
type SortDir   = 'asc' | 'desc'

const SEVERITY_RANK: Record<BugReportSeverity, number> = { critical: 3, major: 2, minor: 1, trivial: 0 }
const PRIORITY_RANK: Record<Priority, number>           = { critical: 3, high: 2, medium: 1, low: 0 }
const STATUS_RANK:   Record<BugReportStatus, number>    = { open: 5, reopened: 4, 'in-progress': 3, retest: 2, fixed: 1, closed: 0 }

// ─── Filter types ─────────────────────────────────────────────────────────────

type StatusFilter   = BugReportStatus | 'all'
type SeverityFilter = BugReportSeverity | 'all'
type PriorityFilter = Priority | 'all'

// ─── Main page ────────────────────────────────────────────────────────────────

export function BugReports() {
  const { reports, addBugReport, updateBugReport, deleteBugReports, nextBugId } = useBugReportsStore()

  // ── Modals ────────────────────────────────────────────────────────────────
  const [modalReport, setModalReport] = useState<BugReport | null>(null)
  const [modalMode,   setModalMode]   = useState<'view' | 'edit'>('view')
  const [showExportMenu, setShowExportMenu] = useState(false)

  function openModal(r: BugReport, mode: 'view' | 'edit' = 'view') {
    setModalReport(r)
    setModalMode(mode)
  }

  function handleSave(updated: BugReport) {
    updateBugReport(updated)
    setModalReport(updated)
    setModalMode('view')
  }

  function handleNewBug() {
    const blank = createBlankBugReport(nextBugId())
    addBugReport(blank)
    openModal(blank, 'edit')
  }

  // ── Selection ─────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<Set<string>>(new Set())

  function toggleSelect(id: string) {
    setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  function handleDeleteSelected() {
    deleteBugReports([...selected])
    setSelected(new Set())
    if (modalReport && selected.has(modalReport.id)) setModalReport(null)
  }

  function handleDeleteOne(id: string) {
    deleteBugReports([id])
    if (modalReport?.id === id) setModalReport(null)
  }

  // ── Filters & Sort ────────────────────────────────────────────────────────
  const [search,         setSearch]         = useState('')
  const [activeTab,      setActiveTab]      = useState<StatusFilter>('all')
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [showFilters,    setShowFilters]    = useState(false)
  const [sortField,      setSortField]      = useState<SortField>('createdAt')
  const [sortDir,        setSortDir]        = useState<SortDir>('desc')

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  const filtered = useMemo(() => {
    let r = reports
    if (activeTab      !== 'all') r = r.filter((b) => b.status   === activeTab)
    if (severityFilter !== 'all') r = r.filter((b) => b.severity === severityFilter)
    if (priorityFilter !== 'all') r = r.filter((b) => b.priority === priorityFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      r = r.filter((b) =>
        b.title.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.featureName.toLowerCase().includes(q) ||
        b.reporter.toLowerCase().includes(q) ||
        b.actualResult.toLowerCase().includes(q),
      )
    }

    return [...r].sort((a, b) => {
      let cmp = 0
      if      (sortField === 'createdAt')   cmp = a.createdAt.localeCompare(b.createdAt)
      else if (sortField === 'severity')    cmp = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
      else if (sortField === 'priority')    cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      else if (sortField === 'status')      cmp = STATUS_RANK[a.status] - STATUS_RANK[b.status]
      else if (sortField === 'featureName') cmp = a.featureName.localeCompare(b.featureName)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [reports, activeTab, severityFilter, priorityFilter, search, sortField, sortDir])

  const filteredIds     = new Set(filtered.map((r) => r.id))
  const selectedVisible = [...selected].filter((id) => filteredIds.has(id))
  const hasFilters      = severityFilter !== 'all' || priorityFilter !== 'all' || search.trim().length > 0

  // Stats
  const stats = {
    total:    reports.length,
    critical: reports.filter((r) => r.severity === 'critical').length,
    major:    reports.filter((r) => r.severity === 'major').length,
    minor:    reports.filter((r) => r.severity === 'minor').length,
    trivial:  reports.filter((r) => r.severity === 'trivial').length,
    open:     reports.filter((r) => r.status === 'open' || r.status === 'reopened').length,
  }

  // Sort indicator helper
  const SortIcon = ({ field }: { field: SortField }) => (
    <ArrowUpDown className={clsx('h-3 w-3 ml-1 inline', sortField === field ? 'text-brand-500' : 'text-slate-300')} aria-hidden="true" />
  )

  // ── Empty state ───────────────────────────────────────────────────────────
  if (reports.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Bug Reports"
          subtitle="Log, track, and manage defects found during testing"
          actions={
            <Button icon={<Plus />} size="sm" onClick={handleNewBug}>
              File Bug
            </Button>
          }
        />
        <Card padding="none">
          <EmptyState
            icon={<Bug />}
            title="No bug reports yet"
            description="Bug reports are generated from failed test cases. Mark a test case as Fail and click the bug icon to file a report."
            action={
              <div className="flex gap-2">
                <Link to="/test-cases">
                  <Button variant="secondary" size="sm" icon={<ClipboardList />}>
                    Go to Test Cases
                  </Button>
                </Link>
                <Button size="sm" icon={<Plus />} onClick={handleNewBug}>
                  File Manually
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

      <PageHeader
        title="Bug Reports"
        subtitle={`${stats.total} report${stats.total !== 1 ? 's' : ''} · ${stats.open} open`}
        actions={
          <div className="flex items-center gap-2">
            {selectedVisible.length > 0 && (
              <Button variant="danger" size="sm" icon={<Trash2 />} onClick={handleDeleteSelected}>
                Delete ({selectedVisible.length})
              </Button>
            )}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                icon={<Download />}
                disabled={reports.length === 0}
                onClick={() => setShowExportMenu((v) => !v)}
              >
                Export
              </Button>
              {showExportMenu && reports.length > 0 && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} aria-hidden="true" />
                  <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-xl z-20">
                    <button type="button"
                      onClick={() => { exportBugReportsCsv(reports); setShowExportMenu(false) }}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors rounded-t-lg flex items-center gap-2">
                      <Download className="h-3.5 w-3.5 text-slate-400" /> Export CSV
                    </button>
                    <button type="button"
                      onClick={() => { exportBugReportsExcel(reports); setShowExportMenu(false) }}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors rounded-b-lg flex items-center gap-2">
                      <Download className="h-3.5 w-3.5 text-slate-400" /> Export Excel (.xls)
                    </button>
                  </div>
                </>
              )}
            </div>
            <Button size="sm" icon={<Plus />} onClick={handleNewBug}>
              File Bug
            </Button>
          </div>
        }
      />

      {/* ── Stats strip ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total',    value: stats.total,    color: 'border-l-brand-500'   },
          { label: 'Critical', value: stats.critical, color: 'border-l-red-600'     },
          { label: 'Major',    value: stats.major,    color: 'border-l-orange-500'  },
          { label: 'Minor',    value: stats.minor,    color: 'border-l-amber-500'   },
          { label: 'Trivial',  value: stats.trivial,  color: 'border-l-slate-400'   },
        ].map((s) => (
          <Card key={s.label} padding="sm" className={`border-l-4 ${s.color}`}>
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* ── Toolbar ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 transition-colors">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, feature, reporter…"
            className="flex-1 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} className="text-slate-300 hover:text-slate-500">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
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

      {/* ── Filter panel ──────────────────────────────────────────────────── */}
      {showFilters && (
        <Card padding="md">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Severity</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all','critical','major','minor','trivial'] as const).map((s) => (
                  <button key={s} type="button"
                    onClick={() => setSeverityFilter(s)}
                    className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      severityFilter === s ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                  >
                    {s === 'all' ? 'All Severities' : SEVERITY_CONFIG[s].label}
                    {s !== 'all' && <span className="ml-1 text-[10px] opacity-70">({reports.filter(r => r.severity === s).length})</span>}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Priority</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all','critical','high','medium','low'] as const).map((p) => (
                  <button key={p} type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      priorityFilter === p ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')}
                  >
                    {p === 'all' ? 'All Priorities' : PRIORITY_CONFIG[p].label}
                    {p !== 'all' && <span className="ml-1 text-[10px] opacity-70">({reports.filter(r => r.priority === p).length})</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {hasFilters && (
            <button type="button"
              onClick={() => { setSeverityFilter('all'); setPriorityFilter('all'); setSearch('') }}
              className="mt-3 text-xs text-brand-600 hover:text-brand-800 font-medium"
            >Clear all filters</button>
          )}
        </Card>
      )}

      {/* ── Status tab bar ────────────────────────────────────────────────── */}
      <div className="flex gap-0 border-b border-slate-200 overflow-x-auto">
        {STATUS_TABS.map((s) => {
          const count = s === 'all' ? reports.length : reports.filter((r) => r.status === s).length
          return (
            <button key={s} type="button"
              onClick={() => setActiveTab(s)}
              className={clsx(
                'px-4 py-2.5 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors',
                activeTab === s ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700',
              )}
            >
              {s === 'all' ? 'All' : STATUS_CONFIG[s].label}
              <span className={clsx('ml-1.5 text-[10px]', activeTab === s ? 'text-brand-500' : 'text-slate-400')}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* ── Select-all bar ─────────────────────────────────────────────────── */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between px-1">
          <button type="button"
            onClick={() => selectedVisible.length === filtered.length ? setSelected(new Set()) : setSelected(new Set(filtered.map((r) => r.id)))}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 transition-colors"
          >
            {selectedVisible.length === filtered.length && filtered.length > 0
              ? <CheckSquare className="h-4 w-4 text-brand-600" />
              : <Square className="h-4 w-4" />}
            {selectedVisible.length > 0 ? `${selectedVisible.length} selected` : 'Select all'}
          </button>
          <p className="text-xs text-slate-400">{filtered.length} report{filtered.length !== 1 ? 's' : ''}</p>
        </div>
      )}

      {/* ── No results ────────────────────────────────────────────────────── */}
      {filtered.length === 0 && (
        <Card padding="none">
          <EmptyState
            icon={<Search />}
            title="No bug reports match"
            description="Try adjusting your search or filters."
            action={<Button variant="secondary" size="sm" onClick={() => { setSearch(''); setActiveTab('all'); setSeverityFilter('all'); setPriorityFilter('all') }}>Clear filters</Button>}
            size="md"
          />
        </Card>
      )}

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      {filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="pl-4 pr-2 py-3 w-8" />
                <th className="px-3 py-3 text-left w-28">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">ID</span>
                </th>
                <th className="px-3 py-3 text-left min-w-[240px]">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Title / Feature</span>
                </th>
                <th className="px-3 py-3 text-left hidden md:table-cell cursor-pointer" onClick={() => toggleSort('severity')}>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Severity <SortIcon field="severity" />
                  </span>
                </th>
                <th className="px-3 py-3 text-left hidden lg:table-cell cursor-pointer" onClick={() => toggleSort('priority')}>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Priority <SortIcon field="priority" />
                  </span>
                </th>
                <th className="px-3 py-3 text-left cursor-pointer" onClick={() => toggleSort('status')}>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Status <SortIcon field="status" />
                  </span>
                </th>
                <th className="px-3 py-3 text-left hidden xl:table-cell">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Reporter</span>
                </th>
                <th className="px-3 py-3 text-left hidden xl:table-cell cursor-pointer" onClick={() => toggleSort('createdAt')}>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Filed <SortIcon field="createdAt" />
                  </span>
                </th>
                <th className="px-3 py-3 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((bug) => {
                const severityConf = SEVERITY_CONFIG[bug.severity]
                const priorityConf = PRIORITY_CONFIG[bug.priority]
                const isActive     = modalReport?.id === bug.id

                return (
                  <tr key={bug.id}
                    className={clsx(
                      'group cursor-pointer transition-colors',
                      `border-l-4 ${severityConf.color}`,
                      isActive ? 'bg-brand-50' : 'hover:bg-slate-50',
                    )}
                  >
                    {/* Checkbox */}
                    <td className="pl-4 pr-2 py-3 w-8">
                      <button type="button" onClick={(e) => { e.stopPropagation(); toggleSelect(bug.id) }}
                        className="text-slate-300 hover:text-brand-500 transition-colors"
                        aria-label={selected.has(bug.id) ? `Deselect ${bug.id}` : `Select ${bug.id}`}
                        aria-pressed={selected.has(bug.id)}>
                        {selected.has(bug.id)
                          ? <CheckSquare className="h-4 w-4 text-brand-600" />
                          : <Square className="h-4 w-4" />}
                      </button>
                    </td>

                    {/* ID */}
                    <td className="px-3 py-3 w-28" onClick={() => openModal(bug, 'view')}>
                      <span className="font-mono text-xs text-slate-500">{bug.id}</span>
                    </td>

                    {/* Title */}
                    <td className="px-3 py-3" onClick={() => openModal(bug, 'view')}>
                      <p className="text-sm font-medium text-slate-800 line-clamp-2 leading-snug">{bug.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{bug.featureName || '—'}</p>
                    </td>

                    {/* Severity */}
                    <td className="px-3 py-3 hidden md:table-cell" onClick={() => openModal(bug, 'view')}>
                      <Badge variant={severityConf.variant} size="sm">{severityConf.label}</Badge>
                    </td>

                    {/* Priority */}
                    <td className="px-3 py-3 hidden lg:table-cell" onClick={() => openModal(bug, 'view')}>
                      <Badge variant={priorityConf.variant} size="sm">{priorityConf.label}</Badge>
                    </td>

                    {/* Status — inline select */}
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={bug.status}
                        onChange={(e) => updateBugReport({ ...bug, status: e.target.value as BugReportStatus, updatedAt: new Date().toISOString() })}
                        className={clsx(
                          'px-2 py-1 text-xs rounded-full border font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500',
                          bug.status === 'open'        && 'bg-red-50    text-red-700    border-red-200',
                          bug.status === 'in-progress' && 'bg-sky-50    text-sky-700    border-sky-200',
                          bug.status === 'fixed'       && 'bg-emerald-50 text-emerald-700 border-emerald-200',
                          bug.status === 'retest'      && 'bg-amber-50  text-amber-700  border-amber-200',
                          bug.status === 'closed'      && 'bg-slate-100 text-slate-600  border-slate-200',
                          bug.status === 'reopened'    && 'bg-purple-50 text-purple-700 border-purple-200',
                        )}
                      >
                        {(Object.keys(STATUS_CONFIG) as BugReportStatus[]).map((s) => (
                          <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                        ))}
                      </select>
                    </td>

                    {/* Reporter */}
                    <td className="px-3 py-3 hidden xl:table-cell" onClick={() => openModal(bug, 'view')}>
                      <span className="text-xs text-slate-500">{bug.reporter || '—'}</span>
                    </td>

                    {/* Filed */}
                    <td className="px-3 py-3 hidden xl:table-cell" onClick={() => openModal(bug, 'view')}>
                      <span className="text-xs text-slate-400">{new Date(bug.createdAt).toLocaleDateString()}</span>
                    </td>

                    {/* Actions */}
                    <td className="px-3 py-3 w-16">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={(e) => { e.stopPropagation(); openModal(bug, 'view') }}
                          className="p-1 text-slate-400 hover:text-brand-600 transition-colors rounded" aria-label="View">
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); openModal(bug, 'edit') }}
                          className="p-1 text-slate-400 hover:text-slate-600 transition-colors rounded" aria-label="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteOne(bug.id) }}
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors rounded" aria-label="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Bulk delete bar ────────────────────────────────────────────────── */}
      {selectedVisible.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 shadow-xl flex items-center justify-between gap-4">
            <span className="text-sm font-medium">{selectedVisible.length} report{selectedVisible.length !== 1 ? 's' : ''} selected</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-slate-400 hover:text-white transition-colors">Clear</button>
              <Button size="sm" variant="danger" icon={<Trash2 />} onClick={handleDeleteSelected}>Delete selected</Button>
            </div>
          </div>
        </div>
      )}

      {/* ── View / Edit Modal ──────────────────────────────────────────────── */}
      {modalReport && (
        <BugEditModal
          report={modalReport}
          mode={modalMode}
          onSave={handleSave}
          onClose={() => setModalReport(null)}
          onEdit={() => setModalMode('edit')}
        />
      )}
    </div>
  )
}

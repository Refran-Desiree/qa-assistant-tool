import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  XCircle,
  Ban,
  Clock,
  ClipboardList,
  Bug,
  TrendingUp,
  Plus,
  ArrowRight,
  Activity,
  Layers,
  RefreshCw,
  BarChart3,
} from 'lucide-react'
import clsx from 'clsx'
import {
  StatCard,
  Card,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  PageHeader,
  EmptyState,
} from '../components/ui'
import type { BadgeVariant } from '../components/ui'
import { useTestCasesStore } from '../store/testCasesStore'
import { useBugReportsStore } from '../store/bugReportsStore'
import type { TestCase, TestCaseStatus } from '../types/testCases'
import type { BugReport, BugReportStatus, BugReportSeverity } from '../types/bugReport'
import type { Priority } from '../data/mockData'

// ─── Display config ───────────────────────────────────────────────────────────

const TC_STATUS_CONFIG: Record<TestCaseStatus, { label: string; variant: BadgeVariant; color: string; bar: string }> = {
  'not-run': { label: 'Not Run', variant: 'neutral', color: 'text-slate-500',  bar: 'bg-slate-300'   },
  pass:      { label: 'Pass',    variant: 'success', color: 'text-emerald-600', bar: 'bg-emerald-500' },
  fail:      { label: 'Fail',    variant: 'danger',  color: 'text-red-600',     bar: 'bg-red-500'     },
  blocked:   { label: 'Blocked', variant: 'warning', color: 'text-amber-600',   bar: 'bg-amber-400'   },
  retest:    { label: 'Retest',  variant: 'info',    color: 'text-sky-600',     bar: 'bg-sky-400'     },
}

const BUG_STATUS_CONFIG: Record<BugReportStatus, { label: string; variant: BadgeVariant; dot: string }> = {
  'open':        { label: 'Open',        variant: 'danger',  dot: 'bg-red-500'     },
  'in-progress': { label: 'In Progress', variant: 'info',    dot: 'bg-sky-500'     },
  'fixed':       { label: 'Fixed',       variant: 'success', dot: 'bg-emerald-500' },
  'retest':      { label: 'Retest',      variant: 'warning', dot: 'bg-amber-500'   },
  'closed':      { label: 'Closed',      variant: 'neutral', dot: 'bg-slate-400'   },
  'reopened':    { label: 'Reopened',    variant: 'purple',  dot: 'bg-purple-500'  },
}

const BUG_SEVERITY_CONFIG: Record<BugReportSeverity, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  major:    { label: 'Major',    variant: 'warning' },
  minor:    { label: 'Minor',    variant: 'info'    },
  trivial:  { label: 'Trivial',  variant: 'neutral' },
}

const PRIORITY_CONFIG: Record<Priority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger'  },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info'    },
  low:      { label: 'Low',      variant: 'neutral' },
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function percent(n: number, total: number): number {
  if (total === 0) return 0
  return Math.round((n / total) * 100)
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  if (mins  < 1)  return 'just now'
  if (mins  < 60) return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

// ─── Activity feed builder ────────────────────────────────────────────────────

type ActivityEntry = {
  id: string
  type: 'case_created' | 'case_pass' | 'case_fail' | 'case_blocked' | 'case_retest' | 'bug_filed' | 'bug_updated'
  message: string
  timestamp: string
}

function buildActivity(cases: TestCase[], bugs: BugReport[]): ActivityEntry[] {
  const entries: ActivityEntry[] = []

  for (const tc of cases) {
    entries.push({
      id:        `created-${tc.id}`,
      type:      'case_created',
      message:   `Test case created: "${tc.title}"`,
      timestamp: tc.createdAt,
    })
    if (tc.status !== 'not-run' && tc.updatedAt !== tc.createdAt) {
      const type: ActivityEntry['type'] =
        tc.status === 'pass'    ? 'case_pass'    :
        tc.status === 'fail'    ? 'case_fail'    :
        tc.status === 'blocked' ? 'case_blocked' : 'case_retest'
      entries.push({
        id:        `exec-${tc.id}`,
        type,
        message:   `Test case marked ${TC_STATUS_CONFIG[tc.status].label}: "${tc.title}"`,
        timestamp: tc.updatedAt,
      })
    }
  }

  for (const bug of bugs) {
    entries.push({
      id:        `bug-filed-${bug.id}`,
      type:      'bug_filed',
      message:   `Bug filed: "${bug.title}"`,
      timestamp: bug.createdAt,
    })
    if (bug.updatedAt !== bug.createdAt) {
      entries.push({
        id:        `bug-updated-${bug.id}`,
        type:      'bug_updated',
        message:   `Bug updated to ${BUG_STATUS_CONFIG[bug.status].label}: "${bug.title}"`,
        timestamp: bug.updatedAt,
      })
    }
  }

  return entries
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 10)
}

function activityStyle(type: ActivityEntry['type']): { bg: string; icon: React.ReactNode } {
  const map: Record<ActivityEntry['type'], { bg: string; icon: React.ReactNode }> = {
    case_created: { bg: 'bg-brand-100 text-brand-600',     icon: <Plus className="h-3.5 w-3.5" />         },
    case_pass:    { bg: 'bg-emerald-100 text-emerald-600', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    case_fail:    { bg: 'bg-red-100 text-red-600',         icon: <XCircle className="h-3.5 w-3.5" />      },
    case_blocked: { bg: 'bg-amber-100 text-amber-600',     icon: <Ban className="h-3.5 w-3.5" />          },
    case_retest:  { bg: 'bg-sky-100 text-sky-600',         icon: <RefreshCw className="h-3.5 w-3.5" />    },
    bug_filed:    { bg: 'bg-red-100 text-red-600',         icon: <Bug className="h-3.5 w-3.5" />          },
    bug_updated:  { bg: 'bg-slate-100 text-slate-600',     icon: <Activity className="h-3.5 w-3.5" />     },
  }
  return map[type]
}

// ─── Donut chart (pure SVG) ───────────────────────────────────────────────────

interface DonutSlice { value: number; color: string; label: string }

function DonutChart({ slices, total }: { slices: DonutSlice[]; total: number }) {
  const r    = 48
  const circ = 2 * Math.PI * r
  let offset = 0

  const segments = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const len  = (s.value / total) * circ
      const seg  = { ...s, offset, len }
      offset += len
      return seg
    })

  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      {/* Track */}
      <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="18" />
      {segments.map((seg, i) => (
        <circle
          key={i}
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={seg.color}
          strokeWidth="18"
          strokeDasharray={`${seg.len} ${circ - seg.len}`}
          strokeDashoffset={-seg.offset}
          strokeLinecap="butt"
          style={{ transform: 'rotate(-90deg)', transformOrigin: '60px 60px' }}
        />
      ))}
      {/* Centre total */}
      <text x="60" y="56" textAnchor="middle" className="text-slate-900" fontSize="20" fontWeight="700" fill="#0f172a">
        {total}
      </text>
      <text x="60" y="72" textAnchor="middle" fontSize="9" fill="#94a3b8">
        total
      </text>
    </svg>
  )
}

// ─── Horizontal bar for feature coverage ─────────────────────────────────────

function FeatureBar({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max === 0 ? 0 : Math.max(4, (count / max) * 100)
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-slate-600 w-32 shrink-0 truncate" title={label}>{label}</span>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-2 bg-brand-500 rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-slate-700 w-6 text-right shrink-0">{count}</span>
    </div>
  )
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export function Dashboard() {
  const { cases } = useTestCasesStore()
  const { reports: bugs } = useBugReportsStore()

  // ── Test case stats ──────────────────────────────────────────────────────
  const total   = cases.length
  const pass    = cases.filter((c) => c.status === 'pass').length
  const fail    = cases.filter((c) => c.status === 'fail').length
  const blocked = cases.filter((c) => c.status === 'blocked').length
  const notRun  = cases.filter((c) => c.status === 'not-run').length
  const retest  = cases.filter((c) => c.status === 'retest').length

  const executed   = pass + fail + blocked + retest
  const passRate   = percent(pass, executed)
  const failRate   = percent(fail, executed)
  const blockedRate = percent(blocked, executed)

  // ── Bug stats ────────────────────────────────────────────────────────────
  const openBugs  = bugs.filter((b) => b.status === 'open' || b.status === 'reopened').length
  const totalBugs = bugs.length

  const bugByStatus = useMemo(() => {
    const map: Partial<Record<BugReportStatus, number>> = {}
    for (const b of bugs) map[b.status] = (map[b.status] ?? 0) + 1
    return map
  }, [bugs])

  const bugBySeverity = useMemo(() => {
    const map: Partial<Record<BugReportSeverity, number>> = {}
    for (const b of bugs) map[b.severity] = (map[b.severity] ?? 0) + 1
    return map
  }, [bugs])

  // ── Feature coverage ─────────────────────────────────────────────────────
  const featureCoverage = useMemo(() => {
    const map = new Map<string, number>()
    for (const tc of cases) {
      const key = tc.featureName || tc.featureCategory
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
  }, [cases])

  const maxFeatureCount = featureCoverage[0]?.count ?? 0

  // ── Recent test cases (last 5 by updatedAt) ───────────────────────────────
  const recentCases = useMemo(
    () => [...cases].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [cases],
  )

  // ── Recent bugs (last 5 by createdAt) ────────────────────────────────────
  const recentBugs = useMemo(
    () => [...bugs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    [bugs],
  )

  // ── Activity feed ────────────────────────────────────────────────────────
  const activity = useMemo(() => buildActivity(cases, bugs), [cases, bugs])

  // ── Donut slices ─────────────────────────────────────────────────────────
  const donutSlices: DonutSlice[] = [
    { value: pass,    color: '#10b981', label: 'Pass'    },
    { value: fail,    color: '#ef4444', label: 'Fail'    },
    { value: blocked, color: '#f59e0b', label: 'Blocked' },
    { value: retest,  color: '#38bdf8', label: 'Retest'  },
    { value: notRun,  color: '#cbd5e1', label: 'Not Run' },
  ]

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Real-time overview of your QA testing activity"
        actions={
          <Link to="/test-cases">
            <Button icon={<Plus />} size="sm">New Test Case</Button>
          </Link>
        }
      />

      {/* ── Stats row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Total Test Cases"
          value={total}
          icon={<ClipboardList />}
          iconColor="text-brand-600"
          iconBg="bg-brand-50"
        />
        <StatCard
          label="Passed"
          value={pass}
          icon={<CheckCircle2 />}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          trend={passRate > 0 ? 'up' : 'neutral'}
          trendValue={executed > 0 ? `${passRate}% pass rate` : 'No executions yet'}
        />
        <StatCard
          label="Failed"
          value={fail}
          icon={<XCircle />}
          iconColor="text-red-600"
          iconBg="bg-red-50"
          trend={fail > 0 ? 'down' : 'neutral'}
          trendValue={executed > 0 ? `${failRate}% fail rate` : undefined}
        />
        <StatCard
          label="Blocked"
          value={blocked}
          icon={<Ban />}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
          trend={blocked > 0 ? 'neutral' : undefined}
          trendValue={executed > 0 ? `${blockedRate}% blocked` : undefined}
        />
        <StatCard
          label="Not Run"
          value={notRun}
          icon={<Clock />}
          iconColor="text-slate-500"
          iconBg="bg-slate-100"
        />
        <StatCard
          label="Open Bugs"
          value={openBugs}
          icon={<Bug />}
          iconColor="text-purple-600"
          iconBg="bg-purple-50"
          trend="neutral"
          trendValue={totalBugs > 0 ? `${totalBugs} total` : undefined}
        />
      </div>

      {/* ── Execution progress bar ── */}
      <Card padding="md">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-800">Test Execution Progress</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {total === 0
                ? 'No test cases yet — go to Test Cases to get started.'
                : `${executed} of ${total} executed · ${notRun} not run`}
            </p>
          </div>
          {executed > 0 && (
            <div className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <span className="text-sm font-bold text-emerald-600">{passRate}% pass rate</span>
            </div>
          )}
        </div>

        <div className="flex rounded-full overflow-hidden h-3 bg-slate-100">
          {total > 0 ? (
            <>
              <div className="bg-emerald-500 transition-all" style={{ width: `${percent(pass, total)}%` }} title={`Pass: ${pass}`} />
              <div className="bg-red-500 transition-all"     style={{ width: `${percent(fail, total)}%` }} title={`Fail: ${fail}`} />
              <div className="bg-amber-400 transition-all"   style={{ width: `${percent(blocked, total)}%` }} title={`Blocked: ${blocked}`} />
              <div className="bg-sky-400 transition-all"     style={{ width: `${percent(retest, total)}%` }} title={`Retest: ${retest}`} />
            </>
          ) : (
            <div className="bg-slate-200 w-full" />
          )}
        </div>

        <div className="flex flex-wrap gap-4 mt-3">
          {donutSlices.map(({ label, color, value }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} aria-hidden="true" />
              <span className="text-xs text-slate-500">{label}</span>
              <span className="text-xs font-semibold text-slate-700">{value}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Second row: Donut chart + Rate cards + Bug summary ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">

        {/* Test Execution Summary — donut */}
        <Card padding="md">
          <CardHeader>
            <CardTitle subtitle="By execution status">Test Execution Summary</CardTitle>
          </CardHeader>
          {total === 0 ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-sm text-slate-400">No test cases yet.</p>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-32 h-32 shrink-0">
                <DonutChart slices={donutSlices} total={total} />
              </div>
              <div className="flex-1 space-y-2">
                {donutSlices.filter((s) => s.value > 0).map(({ label, color, value }) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} aria-hidden="true" />
                    <span className="text-xs text-slate-600 flex-1">{label}</span>
                    <span className="text-xs font-bold text-slate-800">{value}</span>
                    <span className="text-[10px] text-slate-400 w-8 text-right">{percent(value, total)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Pass / Fail / Blocked rate cards */}
        <Card padding="md">
          <CardHeader>
            <CardTitle subtitle="Of executed test cases">Execution Rates</CardTitle>
          </CardHeader>
          {executed === 0 ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-sm text-slate-400">No executions recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {[
                { label: 'Pass Rate',    rate: passRate,    bar: 'bg-emerald-500', text: 'text-emerald-700' },
                { label: 'Fail Rate',    rate: failRate,    bar: 'bg-red-500',     text: 'text-red-700'     },
                { label: 'Blocked Rate', rate: blockedRate, bar: 'bg-amber-400',   text: 'text-amber-700'   },
              ].map(({ label, rate, bar, text }) => (
                <div key={label}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-600">{label}</span>
                    <span className={clsx('text-sm font-bold', text)}>{rate}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={clsx('h-2 rounded-full transition-all', bar)} style={{ width: `${rate}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-slate-400 pt-1">Based on {executed} executed test case{executed !== 1 ? 's' : ''}.</p>
            </div>
          )}
        </Card>

        {/* Bug Summary */}
        <Card padding="md">
          <CardHeader
            action={
              <Link to="/bugs">
                <Button variant="ghost" size="sm" iconPosition="right" icon={<ArrowRight />}>View all</Button>
              </Link>
            }
          >
            <CardTitle subtitle={`${totalBugs} total`}>Bug Summary</CardTitle>
          </CardHeader>
          {totalBugs === 0 ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-sm text-slate-400">No bug reports yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(Object.keys(BUG_STATUS_CONFIG) as BugReportStatus[]).map((status) => {
                const count = bugByStatus[status] ?? 0
                if (count === 0) return null
                const cfg = BUG_STATUS_CONFIG[status]
                return (
                  <div key={status} className="flex items-center gap-2.5 py-1.5 border-b border-slate-100 last:border-0">
                    <span className={clsx('w-2 h-2 rounded-full shrink-0', cfg.dot)} aria-hidden="true" />
                    <span className="text-xs text-slate-600 flex-1">{cfg.label}</span>
                    <span className="text-sm font-bold text-slate-800">{count}</span>
                    <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className={clsx('h-1.5 rounded-full', cfg.dot)} style={{ width: `${percent(count, totalBugs)}%` }} />
                    </div>
                  </div>
                )
              })}

              {/* Severity breakdown */}
              <div className="pt-2 mt-1 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">By Severity</p>
                <div className="flex gap-2 flex-wrap">
                  {(Object.keys(BUG_SEVERITY_CONFIG) as BugReportSeverity[]).map((sev) => {
                    const count = bugBySeverity[sev] ?? 0
                    if (count === 0) return null
                    return (
                      <Badge key={sev} variant={BUG_SEVERITY_CONFIG[sev].variant} size="sm">
                        {BUG_SEVERITY_CONFIG[sev].label}: {count}
                      </Badge>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* ── Third row: Feature coverage + Activity ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Feature Coverage — 2 cols */}
        <div className="xl:col-span-2">
          <Card padding="md">
            <CardHeader
              action={
                <Link to="/features">
                  <Button variant="ghost" size="sm" iconPosition="right" icon={<ArrowRight />}>View features</Button>
                </Link>
              }
            >
              <CardTitle subtitle="Test cases per detected feature">Feature Coverage</CardTitle>
            </CardHeader>
            {featureCoverage.length === 0 ? (
              <EmptyState
                icon={<Layers />}
                title="No feature data"
                description="Run the Website Analyzer and generate test cases to see feature coverage."
                size="sm"
              />
            ) : (
              <div className="space-y-3 mt-1">
                {featureCoverage.map(({ name, count }) => (
                  <FeatureBar key={name} label={name} count={count} max={maxFeatureCount} />
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Recent Activity — 1 col */}
        <div>
          <Card padding="none">
            <CardHeader className="px-5 pt-5 pb-0">
              <CardTitle subtitle="Latest actions">Recent Activity</CardTitle>
            </CardHeader>
            {activity.length === 0 ? (
              <div className="px-5 pb-5 pt-3">
                <p className="text-sm text-slate-400">No activity yet. Start by creating test cases.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 mt-3">
                {activity.map((item) => {
                  const { bg, icon } = activityStyle(item.type)
                  return (
                    <li key={item.id} className="flex gap-3 px-5 py-3">
                      <div className={clsx('shrink-0 flex items-center justify-center w-7 h-7 rounded-full mt-0.5', bg)} aria-hidden="true">
                        {icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-700 leading-snug line-clamp-2">{item.message}</p>
                        <span className="text-[10px] text-slate-400 mt-0.5 block">{relativeTime(item.timestamp)}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* ── Fourth row: Recent test cases + Recent bugs ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        {/* Recent Test Cases */}
        <Card padding="none">
          <CardHeader className="px-5 pt-5 pb-0"
            action={
              <Link to="/test-cases">
                <Button variant="ghost" size="sm" iconPosition="right" icon={<ArrowRight />}>View all</Button>
              </Link>
            }
          >
            <CardTitle subtitle={total > 0 ? `${total} total` : 'None yet'}>Recent Test Cases</CardTitle>
          </CardHeader>
          {recentCases.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-slate-400">No test cases yet.</p>
              <Link to="/scenarios" className="text-xs text-brand-600 hover:underline mt-1 block">
                Go to Test Scenarios to generate them →
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto mt-3">
              <table className="w-full data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th className="min-w-[200px]">Title</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {recentCases.map((tc) => {
                    const stConf  = TC_STATUS_CONFIG[tc.status]
                    const priConf = PRIORITY_CONFIG[tc.priority]
                    return (
                      <tr key={tc.id}>
                        <td><span className="font-mono text-xs text-slate-500">{tc.id}</span></td>
                        <td>
                          <p className="font-medium text-slate-800 text-xs line-clamp-1">{tc.title}</p>
                          <p className="text-[11px] text-slate-400">{tc.featureName}</p>
                        </td>
                        <td><Badge variant={priConf.variant} size="sm">{priConf.label}</Badge></td>
                        <td><Badge variant={stConf.variant} size="sm" dot>{stConf.label}</Badge></td>
                        <td><span className="text-slate-400 text-xs">{relativeTime(tc.updatedAt)}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Recent Bug Reports */}
        <Card padding="none">
          <CardHeader className="px-5 pt-5 pb-0"
            action={
              <Link to="/bugs">
                <Button variant="ghost" size="sm" iconPosition="right" icon={<ArrowRight />}>View all</Button>
              </Link>
            }
          >
            <CardTitle subtitle={totalBugs > 0 ? `${totalBugs} total` : 'None yet'}>Recent Bug Reports</CardTitle>
          </CardHeader>
          {recentBugs.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-slate-400">No bug reports yet.</p>
              <Link to="/test-cases" className="text-xs text-brand-600 hover:underline mt-1 block">
                Mark a test case as Fail to file a bug →
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto mt-3">
              <table className="w-full data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th className="min-w-[180px]">Title</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Filed</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBugs.map((bug) => {
                    const sevConf = BUG_SEVERITY_CONFIG[bug.severity]
                    const stConf  = BUG_STATUS_CONFIG[bug.status]
                    return (
                      <tr key={bug.id}>
                        <td><span className="font-mono text-xs text-slate-500">{bug.id}</span></td>
                        <td>
                          <p className="font-medium text-slate-800 text-xs line-clamp-1">{bug.title}</p>
                          <p className="text-[11px] text-slate-400">{bug.featureName || '—'}</p>
                        </td>
                        <td><Badge variant={sevConf.variant} size="sm">{sevConf.label}</Badge></td>
                        <td><Badge variant={stConf.variant} size="sm" dot>{stConf.label}</Badge></td>
                        <td><span className="text-slate-400 text-xs">{relativeTime(bug.createdAt)}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* ── Empty state when no data at all ── */}
      {total === 0 && totalBugs === 0 && (
        <Card padding="lg" className="border-dashed">
          <div className="flex flex-col items-center text-center gap-4 py-4">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-brand-50">
              <BarChart3 className="h-6 w-6 text-brand-600" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">Dashboard is empty</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Analyze a website, generate features and test scenarios, then convert them to test cases.
                Your real QA data will appear here automatically.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              <Link to="/analyzer"><Button variant="secondary" size="sm">Website Analyzer</Button></Link>
              <Link to="/features"><Button variant="secondary" size="sm">Features</Button></Link>
              <Link to="/scenarios"><Button variant="secondary" size="sm">Test Scenarios</Button></Link>
              <Link to="/test-cases"><Button size="sm" icon={<Plus />}>Test Cases</Button></Link>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}

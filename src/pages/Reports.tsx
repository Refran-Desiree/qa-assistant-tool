import { useState } from 'react'
import {
  Download,
  FileText,
  FileSpreadsheet,
  Bug,
  ClipboardList,
  PlayCircle,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react'
import clsx from 'clsx'
import { PageHeader, Card, Button, Badge } from '../components/ui'
import { useTestCasesStore }   from '../store/testCasesStore'
import { useBugReportsStore }  from '../store/bugReportsStore'
import { useExecutionStore }   from '../store/executionStore'
import {
  exportTestCasesCsv,
  exportTestCasesExcel,
  exportBugReportsCsv,
  exportBugReportsExcel,
  exportExecutionCsv,
  exportExecutionExcel,
  exportQaReportPdf,
} from '../services/exportService'

// ─── Types ────────────────────────────────────────────────────────────────────

type ExportFormat = 'csv' | 'excel' | 'pdf'

interface ExportOption {
  format:   ExportFormat
  label:    string
  ext:      string
  icon:     React.ReactNode
  desc:     string
}

const FORMAT_OPTIONS: ExportOption[] = [
  {
    format: 'csv',
    label:  'CSV',
    ext:    '.csv',
    icon:   <FileText className="h-4 w-4" />,
    desc:   'Comma-separated values. Opens in any spreadsheet application.',
  },
  {
    format: 'excel',
    label:  'Excel',
    ext:    '.xls',
    icon:   <FileSpreadsheet className="h-4 w-4" />,
    desc:   'Excel-compatible format (.xls). Opens in Microsoft Excel and LibreOffice.',
  },
]

// ─── Export card ──────────────────────────────────────────────────────────────

interface ExportCardProps {
  title:       string
  subtitle:    string
  icon:        React.ReactNode
  iconBg:      string
  iconColor:   string
  count:       number
  countLabel:  string
  onCsv:       () => void
  onExcel:     () => void
  disabled?:   boolean
  disabledMsg?: string
}

function ExportCard({
  title, subtitle, icon, iconBg, iconColor,
  count, countLabel,
  onCsv, onExcel,
  disabled = false, disabledMsg,
}: ExportCardProps) {
  const [exporting, setExporting] = useState<ExportFormat | null>(null)

  async function run(format: ExportFormat, fn: () => void) {
    setExporting(format)
    // Small delay so the loading state is visible for instant exports too
    await new Promise((r) => setTimeout(r, 120))
    try { fn() } finally { setExporting(null) }
  }

  return (
    <Card padding="md" className={clsx(disabled && 'opacity-60')}>
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={clsx('flex items-center justify-center w-10 h-10 rounded-xl shrink-0', iconBg, iconColor)}>
          {icon}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
            <Badge variant={count > 0 ? 'default' : 'neutral'} size="sm">
              {count} {countLabel}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>

          {disabled && disabledMsg ? (
            <p className="text-xs text-amber-600 mt-3 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {disabledMsg}
            </p>
          ) : (
            <div className="flex gap-2 mt-3 flex-wrap">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.format}
                  type="button"
                  disabled={disabled || exporting !== null}
                  onClick={() => run(opt.format, opt.format === 'csv' ? onCsv : onExcel)}
                  className={clsx(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    disabled || exporting !== null
                      ? 'opacity-50 cursor-not-allowed bg-slate-50 border-slate-200 text-slate-400'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400 cursor-pointer',
                  )}
                >
                  {exporting === opt.format ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-brand-500" aria-hidden="true" />
                  ) : (
                    <span className="text-slate-400" aria-hidden="true">{opt.icon}</span>
                  )}
                  <Download className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  {opt.label} <span className="text-slate-400 font-normal">{opt.ext}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function Reports() {
  const { cases }   = useTestCasesStore()
  const { reports } = useBugReportsStore()
  const { results } = useExecutionStore()

  const [exportingPdf, setExportingPdf] = useState(false)

  async function handlePdf() {
    setExportingPdf(true)
    await new Promise((r) => setTimeout(r, 120))
    try {
      exportQaReportPdf({
        generatedAt:      new Date().toISOString(),
        testCases:        cases,
        executionResults: results,
        bugReports:       reports,
      })
    } finally {
      setExportingPdf(false)
    }
  }

  const totalData = cases.length + reports.length + results.length
  const hasData   = totalData > 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Export your QA data as CSV, Excel, or a full PDF report"
        actions={
          <Button
            icon={exportingPdf ? <RefreshCw className="animate-spin" /> : <Download />}
            size="sm"
            disabled={!hasData || exportingPdf}
            loading={exportingPdf}
            onClick={handlePdf}
          >
            Export Full PDF Report
          </Button>
        }
      />

      {/* ── Status strip ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: 'Test Cases',        value: cases.length,   color: 'border-l-brand-500'   },
          { label: 'Execution Results', value: results.length, color: 'border-l-emerald-500' },
          { label: 'Bug Reports',       value: reports.length, color: 'border-l-red-500'      },
        ].map((s) => (
          <Card key={s.label} padding="sm" className={`border-l-4 ${s.color}`}>
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* ── PDF QA Report ──────────────────────────────────────────────────── */}
      <Card padding="md" className={clsx('border-2', hasData ? 'border-brand-200 bg-brand-50/30' : 'border-dashed border-slate-200')}>
        <div className="flex items-start gap-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-brand-100 text-brand-700 shrink-0">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-800">Full QA Report</h3>
              <Badge variant={hasData ? 'default' : 'neutral'} size="sm">PDF</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Generates a formatted, print-ready report containing the executive summary, feature
              coverage, all test cases, bug reports, and execution results. Opens a print dialog —
              choose <strong>Save as PDF</strong> in your browser.
            </p>

            {/* What's included */}
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { icon: <CheckCircle2 className="h-3 w-3" />, label: 'Executive Summary', active: true },
                { icon: <ClipboardList className="h-3 w-3" />, label: `${cases.length} Test Cases`, active: cases.length > 0 },
                { icon: <PlayCircle className="h-3 w-3" />, label: `${results.length} Execution Results`, active: results.length > 0 },
                { icon: <Bug className="h-3 w-3" />, label: `${reports.length} Bug Reports`, active: reports.length > 0 },
              ].map(({ icon, label, active }) => (
                <span key={label} className={clsx(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset',
                  active
                    ? 'bg-brand-50 text-brand-700 ring-brand-200'
                    : 'bg-slate-100 text-slate-400 ring-slate-200',
                )}>
                  {icon}
                  {label}
                </span>
              ))}
            </div>

            <div className="mt-4">
              <Button
                icon={exportingPdf ? <RefreshCw className="animate-spin" /> : <Download />}
                disabled={!hasData || exportingPdf}
                loading={exportingPdf}
                onClick={handlePdf}
              >
                {exportingPdf ? 'Preparing…' : 'Generate & Print PDF'}
              </Button>
              {!hasData && (
                <p className="text-xs text-slate-400 mt-2">
                  No data to export yet. Create test cases, run executions, or file bug reports first.
                </p>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* ── Individual exports ─────────────────────────────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Export by Section</h2>
        <div className="space-y-3">

          <ExportCard
            title="Test Cases"
            subtitle="All test case fields: ID, title, feature, steps, expected/actual result, status, severity, notes."
            icon={<ClipboardList className="h-5 w-5" />}
            iconBg="bg-brand-50"
            iconColor="text-brand-600"
            count={cases.length}
            countLabel="cases"
            onCsv={() => exportTestCasesCsv(cases)}
            onExcel={() => exportTestCasesExcel(cases)}
            disabled={cases.length === 0}
            disabledMsg="No test cases to export. Go to Test Cases to create or generate them."
          />

          <ExportCard
            title="Execution Results"
            subtitle="Recorded execution data: result ID, run ID, test case, tester, status, actual result, severity, notes."
            icon={<PlayCircle className="h-5 w-5" />}
            iconBg="bg-emerald-50"
            iconColor="text-emerald-600"
            count={results.length}
            countLabel="results"
            onCsv={() => exportExecutionCsv(results)}
            onExcel={() => exportExecutionExcel(results)}
            disabled={results.length === 0}
            disabledMsg="No execution results yet. Use the Test Execution page to record results."
          />

          <ExportCard
            title="Bug Reports"
            subtitle="All bug report fields: ID, title, feature, environment, steps to reproduce, expected/actual result, severity, priority, status."
            icon={<Bug className="h-5 w-5" />}
            iconBg="bg-red-50"
            iconColor="text-red-600"
            count={reports.length}
            countLabel="reports"
            onCsv={() => exportBugReportsCsv(reports)}
            onExcel={() => exportBugReportsExcel(reports)}
            disabled={reports.length === 0}
            disabledMsg="No bug reports to export. File bugs from failed test cases first."
          />
        </div>
      </div>

      {/* ── Format reference ───────────────────────────────────────────────── */}
      <Card padding="md">
        <h3 className="text-xs font-semibold text-slate-700 mb-3 uppercase tracking-wide">Export Format Reference</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              icon:  <FileText className="h-4 w-4 text-slate-500" />,
              label: 'CSV (.csv)',
              desc:  'Universal format. Opens in Excel, Google Sheets, LibreOffice, and most data tools. Best for importing into other systems.',
            },
            {
              icon:  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />,
              label: 'Excel (.xls)',
              desc:  'Formatted spreadsheet with column headers and styles. Opens natively in Microsoft Excel and LibreOffice Calc.',
            },
            {
              icon:  <FileText className="h-4 w-4 text-brand-600" />,
              label: 'PDF Report',
              desc:  'Print-ready A4 landscape report generated via your browser\'s Print → Save as PDF. No server required.',
            },
          ].map(({ icon, label, desc }) => (
            <div key={label} className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0" aria-hidden="true">{icon}</div>
              <div>
                <p className="text-xs font-semibold text-slate-700">{label}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

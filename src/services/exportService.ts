/**
 * exportService.ts
 *
 * Client-side export utilities — zero external dependencies.
 *
 * CSV  — RFC-4180 compliant comma-separated values.
 * Excel — HTML table in a .xls MIME envelope; opens natively in Excel
 *          and LibreOffice Calc with full column headers.
 * PDF  — Opens a print-optimised window that the browser renders to PDF
 *         via the standard Print → Save as PDF flow.  No binary libraries
 *         required; works in every modern browser.
 */

import type { TestCase }        from '../types/testCases'
import type { BugReport }       from '../types/bugReport'
import type { ExecutionResult } from '../types/execution'

// ─── Download helper ──────────────────────────────────────────────────────────

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function timestamp(): string {
  return new Date().toISOString().slice(0, 10)   // YYYY-MM-DD
}

// ─── CSV helpers ──────────────────────────────────────────────────────────────

/** Escapes a single cell value to RFC-4180. */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  // Wrap in double-quotes if the value contains comma, newline, or double-quote
  if (/[,"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function csvRow(cells: unknown[]): string {
  return cells.map(csvCell).join(',')
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  return [csvRow(headers), ...rows.map(csvRow)].join('\n')
}

// ─── Excel (HTML table → .xls) ───────────────────────────────────────────────
// Excel can open HTML files saved with a .xls extension when the MIME type is
// application/vnd.ms-excel.  All formatting, multi-line cells, and Unicode
// are preserved.

function htmlCell(value: unknown, isHeader = false): string {
  const escaped = String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Preserve newlines inside cells
    .replace(/\n/g, '<br/>')

  if (isHeader) return `<th style="background:#1e3a8a;color:#fff;padding:6px 10px;font-size:12px;white-space:nowrap;">${escaped}</th>`
  return `<td style="padding:5px 10px;font-size:11px;vertical-align:top;border-bottom:1px solid #e2e8f0;">${escaped}</td>`
}

function buildExcel(sheetName: string, headers: string[], rows: unknown[][]): string {
  const thRow  = `<tr>${headers.map((h) => htmlCell(h, true)).join('')}</tr>`
  const tdRows = rows.map((r) => `<tr>${r.map((c) => htmlCell(c)).join('')}</tr>`).join('\n')

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8">
  <!--[if gte mso 9]>
  <xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>${sheetName}</x:Name>
    <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
    </x:ExcelWorksheet>
  </x:ExcelWorksheets></x:ExcelWorkbook></xml>
  <![endif]-->
  <style>
    body { font-family: Calibri, Arial, sans-serif; }
    table { border-collapse: collapse; width: 100%; }
  </style>
</head>
<body>
<table>
  <thead>${thRow}</thead>
  <tbody>${tdRows}</tbody>
</table>
</body>
</html>`
}

// ─── Test Cases ───────────────────────────────────────────────────────────────

const TC_HEADERS = [
  'ID', 'Title', 'Feature', 'Category', 'Test Type', 'Priority',
  'Preconditions', 'Test Data', 'Steps', 'Expected Result',
  'Actual Result', 'Status', 'Severity', 'Notes',
  'Source Scenario', 'Created At', 'Updated At',
]

function tcRow(tc: TestCase): unknown[] {
  return [
    tc.id,
    tc.title,
    tc.featureName,
    tc.featureCategory,
    tc.testType,
    tc.priority,
    tc.preconditions.join('\n'),
    tc.testData.join('\n'),
    tc.steps.map((s) => `${s.stepNumber}. ${s.action}`).join('\n'),
    tc.expectedResult,
    tc.actualResult,
    tc.status,
    tc.severity,
    tc.notes,
    tc.sourceScenarioId ?? '',
    new Date(tc.createdAt).toLocaleString(),
    new Date(tc.updatedAt).toLocaleString(),
  ]
}

export function exportTestCasesCsv(cases: TestCase[]): void {
  const csv = buildCsv(TC_HEADERS, cases.map(tcRow))
  download(`test-cases-${timestamp()}.csv`, csv, 'text/csv;charset=utf-8;')
}

export function exportTestCasesExcel(cases: TestCase[]): void {
  const html = buildExcel('Test Cases', TC_HEADERS, cases.map(tcRow))
  download(`test-cases-${timestamp()}.xls`, html, 'application/vnd.ms-excel')
}

// ─── Execution Results ────────────────────────────────────────────────────────

const EXEC_HEADERS = [
  'Result ID', 'Run ID', 'Test Case ID', 'Test Case Title', 'Feature',
  'Priority', 'Status', 'Tester', 'Executed At',
  'Actual Result', 'Fail Severity', 'Steps to Reproduce', 'Notes',
]

function execRow(r: ExecutionResult): unknown[] {
  return [
    r.id,
    r.runId,
    r.testCaseId,
    r.testCaseTitle,
    r.featureName,
    r.priority,
    r.status,
    r.tester,
    r.executedAt ? new Date(r.executedAt).toLocaleString() : '',
    r.actualResult,
    r.failSeverity,
    r.stepsToReproduce,
    r.notes,
  ]
}

export function exportExecutionCsv(results: ExecutionResult[]): void {
  const csv = buildCsv(EXEC_HEADERS, results.map(execRow))
  download(`execution-results-${timestamp()}.csv`, csv, 'text/csv;charset=utf-8;')
}

export function exportExecutionExcel(results: ExecutionResult[]): void {
  const html = buildExcel('Execution Results', EXEC_HEADERS, results.map(execRow))
  download(`execution-results-${timestamp()}.xls`, html, 'application/vnd.ms-excel')
}

// ─── Bug Reports ──────────────────────────────────────────────────────────────

const BUG_HEADERS = [
  'Bug ID', 'Title', 'Feature', 'Feature Category',
  'Linked Test Case', 'OS', 'Browser', 'App Version', 'Device',
  'Steps to Reproduce', 'Expected Result', 'Actual Result',
  'Severity', 'Priority', 'Status', 'Reporter',
  'Notes', 'Filed At', 'Updated At',
]

function bugRow(b: BugReport): unknown[] {
  return [
    b.id,
    b.title,
    b.featureName,
    b.featureCategory,
    b.linkedTestCaseId ?? '',
    b.environment.os,
    b.environment.browser,
    b.environment.appVersion,
    b.environment.device,
    b.stepsToReproduce,
    b.expectedResult,
    b.actualResult,
    b.severity,
    b.priority,
    b.status,
    b.reporter,
    b.notes,
    new Date(b.createdAt).toLocaleString(),
    new Date(b.updatedAt).toLocaleString(),
  ]
}

export function exportBugReportsCsv(reports: BugReport[]): void {
  const csv = buildCsv(BUG_HEADERS, reports.map(bugRow))
  download(`bug-reports-${timestamp()}.csv`, csv, 'text/csv;charset=utf-8;')
}

export function exportBugReportsExcel(reports: BugReport[]): void {
  const html = buildExcel('Bug Reports', BUG_HEADERS, reports.map(bugRow))
  download(`bug-reports-${timestamp()}.xls`, html, 'application/vnd.ms-excel')
}

// ─── QA Report PDF ────────────────────────────────────────────────────────────

export interface QaReportData {
  generatedAt: string
  testCases:         TestCase[]
  executionResults:  ExecutionResult[]
  bugReports:        BugReport[]
}

/**
 * Opens a formatted HTML page in a new window optimised for printing to PDF.
 * The tester uses their browser's Print → Save as PDF function.
 */
export function exportQaReportPdf(data: QaReportData): void {
  const { generatedAt, testCases, executionResults, bugReports } = data

  const total   = testCases.length
  const pass    = testCases.filter((c) => c.status === 'pass').length
  const fail    = testCases.filter((c) => c.status === 'fail').length
  const blocked = testCases.filter((c) => c.status === 'blocked').length
  const notRun  = testCases.filter((c) => c.status === 'not-run').length
  const executed = pass + fail + blocked
  const passRate = executed > 0 ? Math.round((pass / executed) * 100) : 0

  const openBugs     = bugReports.filter((b) => b.status === 'open' || b.status === 'reopened').length
  const criticalBugs = bugReports.filter((b) => b.severity === 'critical').length

  // ── Feature coverage table ──────────────────────────────────────────────
  const featureMap = new Map<string, { pass: number; fail: number; blocked: number; notRun: number }>()
  for (const tc of testCases) {
    const key = tc.featureName || tc.featureCategory
    if (!featureMap.has(key)) featureMap.set(key, { pass: 0, fail: 0, blocked: 0, notRun: 0 })
    const f = featureMap.get(key)!
    if      (tc.status === 'pass')    f.pass++
    else if (tc.status === 'fail')    f.fail++
    else if (tc.status === 'blocked') f.blocked++
    else                              f.notRun++
  }
  const featureRows = Array.from(featureMap.entries())
    .map(([name, c]) => `
      <tr>
        <td>${name}</td>
        <td style="text-align:center">${c.pass}</td>
        <td style="text-align:center;color:#dc2626">${c.fail}</td>
        <td style="text-align:center;color:#d97706">${c.blocked}</td>
        <td style="text-align:center;color:#94a3b8">${c.notRun}</td>
        <td style="text-align:center">${c.pass + c.fail + c.blocked + c.notRun}</td>
      </tr>`)
    .join('')

  // ── Test cases table (failed/blocked first) ─────────────────────────────
  const sortedCases = [...testCases].sort((a, b) => {
    const rank: Record<string, number> = { fail: 0, blocked: 1, retest: 2, 'not-run': 3, pass: 4 }
    return (rank[a.status] ?? 5) - (rank[b.status] ?? 5)
  })

  const tcRows = sortedCases.map((tc) => {
    const color = tc.status === 'pass' ? '#16a34a' : tc.status === 'fail' ? '#dc2626' : tc.status === 'blocked' ? '#d97706' : '#94a3b8'
    return `
      <tr>
        <td class="mono">${tc.id}</td>
        <td>${tc.title}</td>
        <td>${tc.featureName}</td>
        <td>${tc.priority}</td>
        <td style="color:${color};font-weight:600">${tc.status}</td>
        <td>${tc.actualResult || '—'}</td>
      </tr>`
  }).join('')

  // ── Bug table ────────────────────────────────────────────────────────────
  const bugRows = bugReports.map((b) => {
    const color = b.severity === 'critical' ? '#dc2626' : b.severity === 'major' ? '#d97706' : '#64748b'
    return `
      <tr>
        <td class="mono">${b.id}</td>
        <td>${b.title}</td>
        <td>${b.featureName || '—'}</td>
        <td style="color:${color};font-weight:600">${b.severity}</td>
        <td>${b.priority}</td>
        <td>${b.status}</td>
        <td>${b.reporter || '—'}</td>
      </tr>`
  }).join('')

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>QA Report — ${new Date(generatedAt).toLocaleDateString()}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #1e293b; background: #fff; }
    .page { max-width: 960px; margin: 0 auto; padding: 32px 40px; }
    h1 { font-size: 20pt; font-weight: 700; color: #1e3a8a; margin-bottom: 4px; }
    h2 { font-size: 12pt; font-weight: 700; color: #1e40af; margin: 24px 0 8px; border-bottom: 2px solid #dbeafe; padding-bottom: 4px; }
    .meta { font-size: 9pt; color: #64748b; margin-bottom: 24px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; }
    .kpi .val { font-size: 22pt; font-weight: 700; color: #1e293b; }
    .kpi .lbl { font-size: 8pt; color: #64748b; margin-top: 2px; text-transform: uppercase; letter-spacing: .05em; }
    .pass-bar { height: 10px; background: #f1f5f9; border-radius: 5px; overflow: hidden; margin: 8px 0 4px; display: flex; }
    .bar-pass    { background: #10b981; }
    .bar-fail    { background: #ef4444; }
    .bar-blocked { background: #f59e0b; }
    .bar-notrun  { background: #cbd5e1; }
    table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-bottom: 16px; }
    th { background: #1e3a8a; color: #fff; text-align: left; padding: 6px 10px; font-size: 9pt; }
    td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .mono { font-family: 'Courier New', monospace; font-size: 8.5pt; }
    .note { font-size: 8pt; color: #94a3b8; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @page { margin: 20mm; size: A4 landscape; }
    @media print {
      .page { padding: 0; max-width: none; }
      h2 { page-break-before: auto; }
      table { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
<div class="page">
  <h1>QA Testing Report</h1>
  <p class="meta">Generated on ${new Date(generatedAt).toLocaleString()}</p>

  <h2>Executive Summary</h2>
  <div class="kpi-grid">
    <div class="kpi"><div class="val">${total}</div><div class="lbl">Total Test Cases</div></div>
    <div class="kpi"><div class="val" style="color:#10b981">${pass}</div><div class="lbl">Passed</div></div>
    <div class="kpi"><div class="val" style="color:#ef4444">${fail}</div><div class="lbl">Failed</div></div>
    <div class="kpi"><div class="val" style="color:#1e40af">${passRate}%</div><div class="lbl">Pass Rate</div></div>
    <div class="kpi"><div class="val" style="color:#f59e0b">${blocked}</div><div class="lbl">Blocked</div></div>
    <div class="kpi"><div class="val" style="color:#94a3b8">${notRun}</div><div class="lbl">Not Run</div></div>
    <div class="kpi"><div class="val" style="color:#dc2626">${openBugs}</div><div class="lbl">Open Bugs</div></div>
    <div class="kpi"><div class="val" style="color:#dc2626">${criticalBugs}</div><div class="lbl">Critical Bugs</div></div>
  </div>

  ${total > 0 ? `
  <div class="pass-bar">
    <div class="bar-pass"    style="width:${Math.round(pass/total*100)}%"></div>
    <div class="bar-fail"    style="width:${Math.round(fail/total*100)}%"></div>
    <div class="bar-blocked" style="width:${Math.round(blocked/total*100)}%"></div>
    <div class="bar-notrun"  style="width:${Math.round(notRun/total*100)}%"></div>
  </div>
  <p style="font-size:8pt;color:#64748b">■ Pass &nbsp; ■ Fail &nbsp; ■ Blocked &nbsp; ■ Not Run</p>` : ''}

  ${featureMap.size > 0 ? `
  <h2>Feature Coverage</h2>
  <table>
    <thead><tr><th>Feature</th><th>Pass</th><th>Fail</th><th>Blocked</th><th>Not Run</th><th>Total</th></tr></thead>
    <tbody>${featureRows}</tbody>
  </table>` : ''}

  ${testCases.length > 0 ? `
  <h2>Test Cases (${testCases.length})</h2>
  <table>
    <thead><tr><th>ID</th><th>Title</th><th>Feature</th><th>Priority</th><th>Status</th><th>Actual Result</th></tr></thead>
    <tbody>${tcRows}</tbody>
  </table>` : ''}

  ${bugReports.length > 0 ? `
  <h2>Bug Reports (${bugReports.length})</h2>
  <table>
    <thead><tr><th>ID</th><th>Title</th><th>Feature</th><th>Severity</th><th>Priority</th><th>Status</th><th>Reporter</th></tr></thead>
    <tbody>${bugRows}</tbody>
  </table>` : ''}

  ${executionResults.length > 0 ? `
  <h2>Execution Results (${executionResults.length})</h2>
  <table>
    <thead><tr><th>Result ID</th><th>Test Case</th><th>Feature</th><th>Status</th><th>Tester</th><th>Executed At</th></tr></thead>
    <tbody>
      ${executionResults.map((r) => `
        <tr>
          <td class="mono">${r.id}</td>
          <td>${r.testCaseTitle}</td>
          <td>${r.featureName}</td>
          <td>${r.status}</td>
          <td>${r.tester || '—'}</td>
          <td>${r.executedAt ? new Date(r.executedAt).toLocaleString() : '—'}</td>
        </tr>`).join('')}
    </tbody>
  </table>` : ''}

  <p class="note">
    This report was generated by the QA Testing Assistant on ${new Date(generatedAt).toLocaleString()}.
    All data is sourced directly from the test cases, execution results, and bug reports saved in the application.
  </p>
</div>
<script>window.onload = () => window.print()</script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=1100,height=900')
  if (!win) {
    // Popup blocked — fall back to download
    download(`qa-report-${timestamp()}.html`, html, 'text/html;charset=utf-8;')
    return
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
}

/**
 * bugReportService.ts
 *
 * Pre-fills a BugReport draft from an existing failed TestCase.
 *
 * Rules:
 *  - Never generates a bug report from a test case that is not 'fail' or 'blocked'.
 *  - Every field is editable — this is a draft, not a confirmed defect.
 *  - The tester must save explicitly before the report is persisted.
 */

import type { TestCase, TestCaseSeverity } from '../types/testCases'
import type { BugReport, BugReportSeverity, BugEnvironment } from '../types/bugReport'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Maps TestCaseSeverity → BugReportSeverity.
 * 'n/a' falls back to 'minor' since a bug report requires a concrete severity.
 */
function mapSeverity(s: TestCaseSeverity): BugReportSeverity {
  if (s === 'n/a') return 'minor'
  return s as BugReportSeverity
}

/**
 * Formats the test case steps array into a numbered plain-text reproduction
 * path suitable for the "Steps to Reproduce" field.
 */
function formatSteps(tc: TestCase): string {
  if (tc.steps.length === 0) return ''
  return tc.steps
    .map((s) => `${s.stepNumber}. ${s.action}`)
    .join('\n')
}

/** Detect the current browser from the user-agent string. */
function detectBrowser(): string {
  const ua = navigator.userAgent
  if (/Edg\//.test(ua))     return 'Microsoft Edge'
  if (/Chrome\//.test(ua))  return 'Google Chrome'
  if (/Firefox\//.test(ua)) return 'Mozilla Firefox'
  if (/Safari\//.test(ua))  return 'Apple Safari'
  return 'Unknown Browser'
}

/** Detect the current OS from the user-agent string. */
function detectOs(): string {
  const ua = navigator.userAgent
  if (/Windows NT/.test(ua))   return 'Windows'
  if (/Mac OS X/.test(ua))     return 'macOS'
  if (/Linux/.test(ua))        return 'Linux'
  if (/Android/.test(ua))      return 'Android'
  if (/iPhone|iPad/.test(ua))  return 'iOS'
  return 'Unknown OS'
}

function defaultEnvironment(): BugEnvironment {
  return {
    os:         detectOs(),
    browser:    detectBrowser(),
    appVersion: '',
    device:     'Desktop',
    custom:     '',
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Creates a pre-filled BugReport draft from a failed or blocked TestCase.
 *
 * The caller must pass a unique `bugId` (from `nextBugId()`) and an optional
 * `reporter` name.  The returned object is a *draft* — nothing is persisted
 * until the tester reviews, edits, and explicitly saves it.
 *
 * @throws {Error} if the test case status is not 'fail' or 'blocked'.
 */
export function generateBugReportFromTestCase(
  tc: TestCase,
  bugId: string,
  reporter = '',
): BugReport {
  if (tc.status !== 'fail' && tc.status !== 'blocked') {
    throw new Error(
      `Cannot generate a bug report from a test case with status "${tc.status}". ` +
      'Only failed or blocked test cases can produce bug reports.',
    )
  }

  const now = new Date().toISOString()

  // Build a professional title: strip leading "Verify " so it reads naturally
  // as a defect title, then prefix with the feature name.
  const cleanTitle = tc.title.replace(/^verify\s+/i, '').trim()
  const bugTitle   = `${tc.featureName}: ${cleanTitle.charAt(0).toUpperCase()}${cleanTitle.slice(1)}`

  return {
    id:                 bugId,
    title:              bugTitle,
    featureName:        tc.featureName,
    featureCategory:    tc.featureCategory,
    linkedTestCaseId:   tc.id,
    linkedTestCaseTitle: tc.title,
    environment:        defaultEnvironment(),
    stepsToReproduce:   formatSteps(tc),
    expectedResult:     tc.expectedResult,
    actualResult:       tc.actualResult,
    severity:           mapSeverity(tc.severity),
    priority:           tc.priority,
    status:             'open',
    reporter,
    screenshotDataUrl:  '',
    notes:              tc.notes,
    createdAt:          now,
    updatedAt:          now,
  }
}

/**
 * Creates a blank BugReport with sensible defaults for manual filing.
 * All fields are empty / default — the tester fills everything in.
 */
export function createBlankBugReport(bugId: string, reporter = ''): BugReport {
  const now = new Date().toISOString()
  return {
    id:                  bugId,
    title:               '',
    featureName:         '',
    featureCategory:     'other',
    linkedTestCaseId:    null,
    linkedTestCaseTitle: null,
    environment:         defaultEnvironment(),
    stepsToReproduce:    '',
    expectedResult:      '',
    actualResult:        '',
    severity:            'minor',
    priority:            'medium',
    status:              'open',
    reporter,
    screenshotDataUrl:   '',
    notes:               '',
    createdAt:           now,
    updatedAt:           now,
  }
}

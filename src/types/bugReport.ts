/**
 * bugReport.ts
 *
 * Rich BugReport type for the Bug Report Generator.
 * Extends the minimal mockData.BugReport shape with all fields needed
 * for a professional defect tracking record.
 */

import type { Priority } from '../data/mockData'
import type { FeatureCategory } from './analyzer'

// ─── Status ───────────────────────────────────────────────────────────────────

export type BugReportStatus =
  | 'open'
  | 'in-progress'
  | 'fixed'
  | 'retest'
  | 'closed'
  | 'reopened'

// ─── Severity ─────────────────────────────────────────────────────────────────

export type BugReportSeverity =
  | 'critical'
  | 'major'
  | 'minor'
  | 'trivial'

// ─── Environment ─────────────────────────────────────────────────────────────

export interface BugEnvironment {
  os: string            // e.g. "Windows 11", "macOS 14"
  browser: string       // e.g. "Chrome 120", "Firefox 121"
  appVersion: string    // e.g. "1.0.0", "staging"
  device: string        // e.g. "Desktop", "iPhone 15"
  custom: string        // any extra env detail
}

// ─── Core BugReport type ──────────────────────────────────────────────────────

export interface BugReport {
  /** e.g. BUG-001 */
  id: string

  /** Concise, descriptive title */
  title: string

  /** Feature / module where the bug was found */
  featureName: string
  featureCategory: FeatureCategory

  /** ID of the TestCase that was failing when this bug was filed */
  linkedTestCaseId: string | null
  linkedTestCaseTitle: string | null

  /** Test environment details */
  environment: BugEnvironment

  /**
   * Numbered reproduction steps — stored as a single string so the tester
   * can freely format them (one step per line).
   */
  stepsToReproduce: string

  /** What should have happened */
  expectedResult: string

  /** What actually happened — pulled from the test case's actualResult */
  actualResult: string

  severity: BugReportSeverity
  priority: Priority
  status: BugReportStatus

  /** Name / identifier of the tester who filed the report */
  reporter: string

  /**
   * Optional screenshot stored as a base64 data-URL so it survives
   * localStorage serialisation.  Empty string when not provided.
   */
  screenshotDataUrl: string

  /** Free-form notes */
  notes: string

  /** ISO timestamp when the bug was filed */
  createdAt: string

  /** ISO timestamp of the last edit */
  updatedAt: string
}

// ─── Store snapshot ───────────────────────────────────────────────────────────

export interface BugReportsSnapshot {
  savedAt: string
  reports: BugReport[]
}

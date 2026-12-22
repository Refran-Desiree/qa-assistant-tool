/**
 * execution.ts
 *
 * Types for the Test Execution layer.
 *
 * An ExecutionRun is a named, timestamped session in which a tester works
 * through a set of test cases and records actual results.  Each test case
 * executed within a run produces an ExecutionResult.
 *
 * Execution state is intentionally separate from TestCase.status so that
 * the tester can run the same test case multiple times (regression cycles)
 * without overwriting previous results.  The most recent ExecutionResult
 * for a case is used to update TestCase.status back in the main store once
 * the tester explicitly submits a result.
 */

import type { TestCaseStatus, TestCaseSeverity } from './testCases'
import type { Priority } from '../data/mockData'

// ─── Execution run ────────────────────────────────────────────────────────────

export type RunStatus = 'in-progress' | 'completed' | 'aborted'

export interface ExecutionRun {
  id: string                    // e.g. "RUN-20260103-001"
  name: string                  // e.g. "Sprint 4 Regression"
  tester: string                // tester name / identifier
  startedAt: string             // ISO timestamp
  completedAt: string | null    // ISO timestamp, null while in-progress
  status: RunStatus
  /** IDs of test cases included in this run */
  testCaseIds: string[]
  /** ISO timestamp of last update */
  updatedAt: string
}

// ─── Per-test-case execution result ──────────────────────────────────────────

export interface ExecutionResult {
  id: string                      // e.g. "EXEC-TC-LOGIN-001-1"
  runId: string                   // parent ExecutionRun.id
  testCaseId: string              // TestCase.id
  testCaseTitle: string           // denormalised for display without extra lookups
  featureName: string
  priority: Priority

  /** The tester's recorded actual result narrative */
  actualResult: string

  /** Status the tester chose — never set automatically */
  status: TestCaseStatus

  /** Tester name / identifier */
  tester: string

  /** ISO timestamp when the result was saved */
  executedAt: string | null

  // ── Failure detail (populated when status = 'fail' | 'blocked') ────────────

  /** Failure severity — required when status = 'fail' */
  failSeverity: TestCaseSeverity

  /** Step-by-step reproduction notes when status = 'fail' */
  stepsToReproduce: string

  /** Additional notes */
  notes: string

  /**
   * Screenshot: stored as a base64 data-URL string so it survives
   * localStorage serialisation.  Empty string when not provided.
   */
  screenshotDataUrl: string

  /** Step-level pass/fail tracking — key is stepNumber */
  stepResults: Record<number, StepResult>
}

export interface StepResult {
  stepNumber: number
  passed: boolean | null   // null = not yet evaluated
  note: string
}

// ─── Store snapshot ───────────────────────────────────────────────────────────

export interface ExecutionSnapshot {
  runs: ExecutionRun[]
  results: ExecutionResult[]
  /** ID of the currently active run (if any) */
  activeRunId: string | null
}

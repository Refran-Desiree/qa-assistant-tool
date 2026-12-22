/**
 * testCases.ts
 *
 * Types for the Test Case layer.
 * A TestCase is a detailed, step-by-step specification of HOW to test a
 * scenario.  It is the lowest level of the testing hierarchy:
 *   Feature → Scenario → TestCase
 */

import type { FeatureCategory } from './analyzer'
import type { ScenarioCategory } from './scenarios'
import type { Priority } from '../data/mockData'

// ─── Test case execution status ───────────────────────────────────────────────

export type TestCaseStatus =
  | 'not-run'
  | 'pass'
  | 'fail'
  | 'blocked'
  | 'retest'

// ─── Severity of failure (filled in when status = fail | blocked) ─────────────

export type TestCaseSeverity =
  | 'critical'
  | 'major'
  | 'minor'
  | 'trivial'
  | 'n/a'

// ─── Test step ────────────────────────────────────────────────────────────────

export interface TestStep {
  stepNumber: number
  action: string
  /** Optional expected result for this specific step */
  expectedResult?: string
}

// ─── Core TestCase type ───────────────────────────────────────────────────────

export interface TestCase {
  /** e.g. TC-LOGIN-001 */
  id: string
  /** Professional QA title, e.g. "Verify login with valid credentials" */
  title: string
  /** Which feature this test case belongs to */
  featureId: string
  featureName: string
  featureCategory: FeatureCategory
  /** The scenario type this was generated from */
  testType: ScenarioCategory
  priority: Priority
  /**
   * Preconditions that must be true before executing the test.
   * e.g. "User must have a registered account."
   */
  preconditions: string[]
  /**
   * Concrete test data values to use during execution.
   * e.g. ["Email: test@example.com", "Password: ValidPass123!"]
   */
  testData: string[]
  /** Numbered test steps */
  steps: TestStep[]
  /**
   * Overall expected result (the "Verify when…" statement).
   * e.g. "Verify when a user enters valid credentials, the system should
   *       authenticate and redirect to the dashboard."
   */
  expectedResult: string
  /** Actual result — filled in by tester during execution */
  actualResult: string
  status: TestCaseStatus
  severity: TestCaseSeverity
  /** Free-form notes added by the tester */
  notes: string
  /** ID of the TestScenario this was generated from (if any) */
  sourceScenarioId: string | null
  /** ISO timestamp when the test case was created */
  createdAt: string
  /** ISO timestamp when the test case was last modified */
  updatedAt: string
}

// ─── Store snapshot ───────────────────────────────────────────────────────────

export interface TestCasesSnapshot {
  /** ISO timestamp of last write */
  savedAt: string
  cases: TestCase[]
}

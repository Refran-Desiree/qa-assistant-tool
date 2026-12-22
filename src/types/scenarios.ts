/**
 * scenarios.ts
 *
 * Types for the Test Scenario layer.
 * A TestScenario is a high-level description of WHAT to test.
 * It sits between a DetectedFeature (what exists) and a TestCase (step-by-step).
 */

import type { FeatureCategory } from './analyzer'
import type { Priority } from '../data/mockData'

// ─── Scenario category ────────────────────────────────────────────────────────

export type ScenarioCategory =
  | 'functional'
  | 'positive'
  | 'negative'
  | 'validation'
  | 'boundary'
  | 'edge-case'
  | 'ui'
  | 'usability'
  | 'compatibility'
  | 'security'

// ─── Scenario status ──────────────────────────────────────────────────────────

export type ScenarioStatus =
  | 'not-started'
  | 'in-progress'
  | 'completed'
  | 'skipped'

// ─── Core TestScenario type ───────────────────────────────────────────────────

export interface TestScenario {
  /** e.g. TS-LOGIN-001 */
  id: string
  /** e.g. "Login with Valid Credentials" */
  title: string
  /** The DetectedFeature.id that produced this scenario */
  featureId: string
  /** Display name of the source feature, e.g. "Login" */
  featureName: string
  /** Feature category for grouping/colour */
  featureCategory: FeatureCategory
  /** Testing type */
  category: ScenarioCategory
  priority: Priority
  /** One-sentence description of what this scenario verifies */
  description: string
  /** Ordered suggested steps / checks for a tester to perform */
  steps: string[]
  status: ScenarioStatus
  /** ISO timestamp when the scenario was generated */
  createdAt: string
  /** True when the scenario has been converted to a formal TestCase */
  convertedToTestCase: boolean
}

// ─── Store snapshot ───────────────────────────────────────────────────────────

export interface ScenariosSnapshot {
  /** The FeaturesSnapshot.analyzedUrl that triggered generation */
  sourceUrl: string
  /** ISO timestamp of generation */
  generatedAt: string
  scenarios: TestScenario[]
}

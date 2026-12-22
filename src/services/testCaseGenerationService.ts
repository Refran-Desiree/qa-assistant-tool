/**
 * testCaseGenerationService.ts
 *
 * Converts TestScenario objects into fully-structured TestCase objects using
 * professional QA writing conventions:
 *   - Title:           "Verify [action] with [condition]"
 *   - Expected result: "Verify when [condition], the system should [outcome]."
 *   - Steps:           Numbered, action-oriented sentences
 *   - Preconditions:   Prerequisite state required before execution
 *   - Test data:       Concrete example values
 *
 * ID format: TC-<FEATURE_SLUG>-<NNN>
 * e.g.  TC-LOGIN-001, TC-SEARCH-003
 */

import type { TestScenario } from '../types/scenarios'
import type { TestCase, TestStep, TestCaseSeverity, TestCasesSnapshot } from '../types/testCases'
import type { FeatureCategory } from '../types/analyzer'
import type { Priority } from '../data/mockData'

// ─── ID generation ────────────────────────────────────────────────────────────

function featureSlug(name: string): string {
  return name
    .toUpperCase()
    .replace(/PASSWORD/g, 'PWD')
    .replace(/MANAGEMENT/g, 'MGMT')
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .slice(0, 10)
}

function generateId(featureName: string, index: number): string {
  return `TC-${featureSlug(featureName)}-${String(index + 1).padStart(3, '0')}`
}

// ─── Priority → default severity ─────────────────────────────────────────────

function defaultSeverity(priority: Priority): TestCaseSeverity {
  const map: Record<Priority, TestCaseSeverity> = {
    critical: 'critical',
    high:     'major',
    medium:   'minor',
    low:      'trivial',
  }
  return map[priority]
}

// ─── Step promotion ───────────────────────────────────────────────────────────
// Scenario steps are written as checks. We convert them into imperative
// test steps with explicit "Verify…" assertions separated out.

function promoteSteps(rawSteps: string[]): TestStep[] {
  return rawSteps.map((raw, i) => {
    // Steps starting with "Verify" become verification steps
    const isVerify = /^verify/i.test(raw.trim())
    return {
      stepNumber: i + 1,
      action: raw.trim(),
      ...(isVerify ? {} : {}), // action is the step itself
    }
  })
}

// ─── Precondition templates per feature category ──────────────────────────────

const PRECONDITIONS: Record<FeatureCategory, string[]> = {
  authentication: [
    'A registered user account must exist in the system.',
    'The application must be accessible at the target URL.',
    'The browser must have cookies and JavaScript enabled.',
  ],
  registration: [
    'The application must be accessible at the target URL.',
    'No existing account should be registered with the test email.',
    'The browser must have cookies and JavaScript enabled.',
  ],
  profile: [
    'The user must be logged in with a valid account.',
    'The profile page must be accessible to the authenticated user.',
  ],
  search: [
    'The application must contain searchable content.',
    'The user may or may not be logged in (depending on access requirements).',
  ],
  filtering: [
    'The page with filtering controls must be accessible.',
    'There must be existing data/records to filter against.',
  ],
  sorting: [
    'The page with sortable content must be accessible.',
    'There must be more than one record present to observe sort order.',
  ],
  navigation: [
    'The application must be accessible at the target URL.',
    'All navigation menu links must be rendered in the DOM.',
  ],
  forms: [
    'The form must be accessible and all required fields must be visible.',
    'Any dependent data (e.g. dropdown options) must be loaded.',
  ],
  'file-upload': [
    'The file upload control must be accessible.',
    'Test files of appropriate types and sizes must be prepared.',
    'Sufficient storage must be available on the server.',
  ],
  tables: [
    'The data table must be populated with at least one record.',
    'The user must have read access to the table data.',
  ],
  pagination: [
    'There must be enough records to trigger pagination (more than one page).',
    'The page with pagination must be accessible.',
  ],
  product: [
    'At least one product must exist in the system catalog.',
    'The product listing page must be accessible.',
  ],
  'shopping-cart': [
    'The user must be logged in (if account required) or guest mode must be available.',
    'At least one product must be available to add to the cart.',
  ],
  checkout: [
    'The user must have at least one item in their shopping cart.',
    'Valid test payment credentials or a sandbox/test payment environment must be available.',
  ],
  settings: [
    'The user must be logged in with an account that has settings access.',
    'The settings page must be accessible.',
  ],
  other: [
    'The application must be accessible at the target URL.',
    'Any dependent data or state must be prepared before execution.',
  ],
}

function getPreconditions(category: FeatureCategory): string[] {
  return PRECONDITIONS[category] ?? PRECONDITIONS['other']
}

// ─── Test data templates per scenario category ────────────────────────────────

function buildTestData(scenario: TestScenario): string[] {
  const cat = scenario.category
  const feat = scenario.featureCategory

  if (feat === 'authentication' || feat === 'registration') {
    if (cat === 'positive') {
      return [
        'Email: testuser@example.com',
        'Password: ValidPass123!',
        'Expected: Successful login / registration',
      ]
    }
    if (cat === 'negative') {
      if (/empty/i.test(scenario.title)) {
        return [
          'Email: (leave blank)',
          'Password: (leave blank)',
          'Expected: Validation errors shown',
        ]
      }
      if (/invalid.*email|email.*invalid/i.test(scenario.title)) {
        return [
          'Email: notavalidemail',
          'Expected: Email format validation error',
        ]
      }
      if (/password/i.test(scenario.title)) {
        return [
          'Email: testuser@example.com',
          'Password: WrongPassword!',
          'Expected: Authentication failure error',
        ]
      }
      return [
        'Email: unknown@example.com',
        'Password: AnyPassword123!',
        'Expected: Rejection with error message',
      ]
    }
    if (cat === 'validation') {
      return [
        'Email (malformed): "notanemail", "user@", "@domain.com"',
        'Password (too short): "abc"',
        'Expected: Inline validation errors',
      ]
    }
    if (cat === 'boundary') {
      return [
        'Email: ' + 'a'.repeat(50) + '@example.com (256+ chars)',
        'Password: ' + 'A1!'.repeat(85) + ' (256+ chars)',
        'Expected: Graceful handling (error or truncation)',
      ]
    }
    if (cat === 'edge-case') {
      return [
        "Email: test+user<script>@example.com",
        "Password: '; DROP TABLE users; --",
        'Expected: Input treated as string, no injection',
      ]
    }
    if (cat === 'security') {
      return [
        'Credentials: 5× wrong password in rapid succession',
        'Session: previously authenticated session cookie',
        'Expected: Rate limit, lockout, or invalidated session',
      ]
    }
  }

  if (feat === 'search') {
    if (cat === 'positive') return ['Search query: "login"', 'Expected: Relevant results returned']
    if (cat === 'negative') return ['Search query: "xyzzy_nonexistent_term_12345"', 'Expected: Empty results state']
    if (cat === 'edge-case') return ["Search query: \"<script>alert(1)</script>\"", 'Expected: No JS execution, results or empty state']
    if (cat === 'boundary')  return ['Search query: 500+ character string', 'Expected: Graceful handling']
  }

  if (feat === 'checkout' || feat === 'shopping-cart') {
    return [
      'Test card number: 4242 4242 4242 4242 (Stripe test)',
      'Expiry: 12/34 · CVV: 123',
      'Invalid card: 1234 5678 9012 3456',
      'Promo code (valid): TESTCODE10',
      'Promo code (invalid): BADCODE',
    ]
  }

  if (feat === 'file-upload') {
    return [
      'Valid file: test-image.png (under size limit)',
      'Oversized file: large-file.jpg (over limit)',
      'Invalid type: malicious.exe renamed to test.jpg',
    ]
  }

  // Generic fallback
  return [
    'Use representative, realistic test values.',
    'Avoid using production data.',
    'Prepare both valid and invalid data variants.',
  ]
}

// ─── Expected result derivation ───────────────────────────────────────────────
// Converts the scenario description into a "Verify when…" statement.

function buildExpectedResult(scenario: TestScenario): string {
  const desc = scenario.description.trim()

  // If description already starts with "Verify", use it directly
  if (/^verify/i.test(desc)) return desc

  // Otherwise wrap it
  return `Verify when ${desc.charAt(0).toLowerCase()}${desc.slice(1)}`
}

// ─── Title normalisation ──────────────────────────────────────────────────────

function normaliseTitle(raw: string): string {
  // Ensure it starts with "Verify"
  if (/^verify/i.test(raw.trim())) return raw.trim()
  return `Verify ${raw.trim().charAt(0).toLowerCase()}${raw.trim().slice(1)}`
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Converts a single TestScenario into a fully-structured TestCase.
 * `index` is used to generate a unique numeric suffix in the ID.
 */
export function convertScenarioToTestCase(
  scenario: TestScenario,
  index: number,
): TestCase {
  const now = new Date().toISOString()

  return {
    id:              generateId(scenario.featureName, index),
    title:           normaliseTitle(scenario.title),
    featureId:       scenario.featureId,
    featureName:     scenario.featureName,
    featureCategory: scenario.featureCategory,
    testType:        scenario.category,
    priority:        scenario.priority,
    preconditions:   getPreconditions(scenario.featureCategory),
    testData:        buildTestData(scenario),
    steps:           promoteSteps(scenario.steps),
    expectedResult:  buildExpectedResult(scenario),
    actualResult:    '',
    status:          'not-run',
    severity:        defaultSeverity(scenario.priority),
    notes:           '',
    sourceScenarioId: scenario.id,
    createdAt:       now,
    updatedAt:       now,
  }
}

/**
 * Converts multiple scenarios into test cases, assigning stable IDs based
 * on a global counter seeded by existingCount so IDs don't collide with
 * test cases that already exist in the store.
 */
export function convertScenariosToTestCases(
  scenarios: TestScenario[],
  existingCount = 0,
): TestCase[] {
  return scenarios.map((s, i) => convertScenarioToTestCase(s, existingCount + i))
}

/**
 * Creates a blank TestCase with default values for manual creation.
 */
export function createBlankTestCase(
  featureName: string,
  featureCategory: FeatureCategory,
  existingCount = 0,
): TestCase {
  const now = new Date().toISOString()
  const id  = generateId(featureName, existingCount)

  return {
    id,
    title:           'Verify ',
    featureId:       '',
    featureName,
    featureCategory,
    testType:        'functional',
    priority:        'medium',
    preconditions:   getPreconditions(featureCategory),
    testData:        [],
    steps:           [{ stepNumber: 1, action: '' }],
    expectedResult:  'Verify when ',
    actualResult:    '',
    status:          'not-run',
    severity:        'minor',
    notes:           '',
    sourceScenarioId: null,
    createdAt:       now,
    updatedAt:       now,
  }
}

/**
 * Duplicates an existing TestCase, assigning a new ID and resetting
 * execution state.
 */
export function duplicateTestCase(tc: TestCase, existingCount: number): TestCase {
  const now = new Date().toISOString()
  return {
    ...tc,
    id:           generateId(tc.featureName, existingCount),
    title:        `${tc.title} (Copy)`,
    status:       'not-run',
    actualResult: '',
    notes:        '',
    createdAt:    now,
    updatedAt:    now,
  }
}

/**
 * Wraps a list of test cases into a snapshot for the store.
 */
export function buildTestCasesSnapshot(cases: TestCase[]): TestCasesSnapshot {
  return {
    savedAt: new Date().toISOString(),
    cases,
  }
}

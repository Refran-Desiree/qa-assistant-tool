/**
 * coverageAnalysisService.ts
 *
 * Cross-references existing TestCase[] and TestScenario[] against the full
 * scenario template library to produce:
 *
 *  1. Coverage gaps per feature — which ScenarioCategory types are missing
 *  2. Duplicate / redundant test detection — test cases with near-identical titles
 *  3. QA suggestions per feature — structured recommendations across all testing dimensions
 *  4. An overall coverage health score
 *
 * Everything is rule-based and deterministic — no AI or external services.
 * All language is phrased as "consider adding" or "may be missing", never
 * as "the application has a defect" or "the application is broken".
 */

import type { DetectedFeature, FeatureCategory } from '../types/analyzer'
import type { TestCase } from '../types/testCases'
import type { TestScenario, ScenarioCategory } from '../types/scenarios'

// ─── All scenario categories the system knows about ───────────────────────────

const ALL_SCENARIO_CATEGORIES: ScenarioCategory[] = [
  'functional',
  'positive',
  'negative',
  'validation',
  'boundary',
  'edge-case',
  'ui',
  'usability',
  'compatibility',
  'security',
]

// ─── Which categories are considered "essential" for full coverage ────────────

const ESSENTIAL_CATEGORIES: ScenarioCategory[] = [
  'positive',
  'negative',
  'validation',
]

const RECOMMENDED_CATEGORIES: ScenarioCategory[] = [
  'functional',
  'boundary',
  'edge-case',
  'ui',
]

// ─── Coverage gap types ───────────────────────────────────────────────────────

export type CoverageGapSeverity = 'critical' | 'important' | 'suggested'

export interface CoverageGap {
  /** Short title, e.g. "No negative tests" */
  title: string
  /** Detailed description of what is missing */
  description: string
  /** How important is this gap */
  severity: CoverageGapSeverity
  /** The missing scenario category (if category-specific) */
  missingCategory?: ScenarioCategory
  /** Concrete example test titles the tester could add */
  exampleTests: string[]
}

// ─── QA suggestion types ──────────────────────────────────────────────────────

export type SuggestionCategory =
  | 'functional'
  | 'ui'
  | 'validation'
  | 'negative'
  | 'boundary'
  | 'edge-case'
  | 'compatibility'
  | 'accessibility'
  | 'security'
  | 'performance'

export interface QaSuggestion {
  category:    SuggestionCategory
  title:       string
  description: string
  /** Ordered checks the tester should consider performing */
  checks:      string[]
  /** 'new' = not covered at all | 'partial' = some coverage exists */
  coverage:    'none' | 'partial' | 'good'
}

// ─── Per-feature analysis result ─────────────────────────────────────────────

export interface FeatureCoverageAnalysis {
  featureId:   string
  featureName: string
  featureCategory: FeatureCategory

  /** Total test cases linked to this feature */
  testCaseCount: number
  /** Scenario categories that have at least one test case */
  coveredCategories:  ScenarioCategory[]
  /** Scenario categories with zero test cases */
  missingCategories:  ScenarioCategory[]

  /** Identified coverage gaps (missing or weak areas) */
  gaps: CoverageGap[]

  /** Structured QA suggestions across all testing dimensions */
  suggestions: QaSuggestion[]

  /**
   * Near-duplicate test case IDs detected within this feature.
   * Groups of cases that have very similar titles.
   */
  potentialDuplicates: Array<{ ids: string[]; reason: string }>

  /** 0–100 score based on category coverage breadth */
  coverageScore: number

  /** What the existing tests cover well */
  existingCoverageNote: string
}

// ─── Overall analysis result ──────────────────────────────────────────────────

export interface CoverageAnalysisResult {
  analysedAt:     string
  features:       FeatureCoverageAnalysis[]
  /** Features with zero test cases */
  untestedFeatures: DetectedFeature[]
  /** Features with only positive tests (no negative/validation) */
  positivesOnlyFeatures: string[]
  /** Overall pass: % of features with at least essential coverage */
  overallHealthScore: number
  /** High-level summary text */
  summary: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function titleSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean))
  const wordsB = new Set(b.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean))
  const intersection = [...wordsA].filter((w) => wordsB.has(w)).length
  const union = new Set([...wordsA, ...wordsB]).size
  return union === 0 ? 0 : intersection / union
}

function detectDuplicates(cases: TestCase[]): Array<{ ids: string[]; reason: string }> {
  const groups: Array<{ ids: string[]; reason: string }> = []
  const used = new Set<string>()

  for (let i = 0; i < cases.length; i++) {
    if (used.has(cases[i].id)) continue
    const group = [cases[i].id]
    for (let j = i + 1; j < cases.length; j++) {
      if (used.has(cases[j].id)) continue
      if (titleSimilarity(cases[i].title, cases[j].title) >= 0.72) {
        group.push(cases[j].id)
        used.add(cases[j].id)
      }
    }
    if (group.length > 1) {
      used.add(cases[i].id)
      groups.push({
        ids: group,
        reason: `These test cases have very similar titles and may be testing the same thing: "${cases[i].title}"`,
      })
    }
  }
  return groups
}

function scoreFromCategories(covered: ScenarioCategory[]): number {
  const coveredSet = new Set(covered)
  const essentialHit = ESSENTIAL_CATEGORIES.filter((c) => coveredSet.has(c)).length
  const recommendedHit = RECOMMENDED_CATEGORIES.filter((c) => coveredSet.has(c)).length
  const otherHit = ALL_SCENARIO_CATEGORIES.filter(
    (c) => !ESSENTIAL_CATEGORIES.includes(c) && !RECOMMENDED_CATEGORIES.includes(c) && coveredSet.has(c),
  ).length

  const essentialScore    = (essentialHit / ESSENTIAL_CATEGORIES.length) * 50
  const recommendedScore  = (recommendedHit / RECOMMENDED_CATEGORIES.length) * 35
  const otherScore        = (otherHit / 4) * 15  // max 4 others (ui, usability, compat, security)

  return Math.min(100, Math.round(essentialScore + recommendedScore + otherScore))
}

function buildExistingNote(covered: ScenarioCategory[], featureName: string): string {
  if (covered.length === 0) return `No test cases exist for ${featureName} yet.`
  const labels: Record<ScenarioCategory, string> = {
    functional:    'functional',
    positive:      'positive (happy path)',
    negative:      'negative',
    validation:    'validation',
    boundary:      'boundary',
    'edge-case':   'edge case',
    ui:            'UI',
    usability:     'usability',
    compatibility: 'compatibility',
    security:      'security',
  }
  const coveredNames = covered.map((c) => labels[c]).join(', ')
  return `Existing tests cover: ${coveredNames}.`
}

// ─── Gap rules per missing category ──────────────────────────────────────────

const CATEGORY_LABEL: Record<ScenarioCategory, string> = {
  functional:    'Functional',
  positive:      'Positive (Happy Path)',
  negative:      'Negative',
  validation:    'Validation',
  boundary:      'Boundary',
  'edge-case':   'Edge Case',
  ui:            'UI',
  usability:     'Usability',
  compatibility: 'Compatibility',
  security:      'Security',
}

function gapForMissingCategory(
  cat: ScenarioCategory,
  featureName: string,
  featureCategory: FeatureCategory,
): CoverageGap {
  const examplesByCategory: Partial<Record<FeatureCategory, Partial<Record<ScenarioCategory, string[]>>>> = {
    authentication: {
      positive:   [`Verify ${featureName} with valid credentials succeeds`],
      negative:   [`Verify ${featureName} with wrong password is rejected`, `Verify ${featureName} with unregistered email is rejected`],
      validation: [`Verify ${featureName} shows error for invalid email format`, `Verify required fields cannot be empty`],
      boundary:   [`Verify ${featureName} handles extremely long password (256+ chars)`, `Verify ${featureName} handles minimum-length password`],
      'edge-case': [`Verify ${featureName} handles special characters in password`, `Verify ${featureName} handles SQL injection attempt in email field`],
      ui:         [`Verify password field masks input by default`, `Verify submit button shows loading state`],
      security:   [`Check whether ${featureName} has rate-limiting or lockout after repeated failures`, `Check that session tokens are invalidated on logout`],
      compatibility: [`Verify ${featureName} works on Chrome, Firefox, Safari, and Edge`],
      usability:  [`Verify ${featureName} error messages are clear and actionable`],
    },
    registration: {
      positive:   [`Verify ${featureName} with all valid data creates account`],
      negative:   [`Verify ${featureName} rejects duplicate email`, `Verify ${featureName} rejects mismatched passwords`],
      validation: [`Verify ${featureName} enforces password strength rules`, `Verify required fields are validated`],
      boundary:   [`Verify ${featureName} accepts maximum-length email address`],
      'edge-case': [`Verify ${featureName} handles special characters in username`],
      security:   [`Check whether ${featureName} error messages reveal if an email is already registered`],
    },
    search: {
      positive:   [`Verify ${featureName} with a known term returns relevant results`],
      negative:   [`Verify ${featureName} with unknown term shows empty state`, `Verify ${featureName} with empty query is handled`],
      validation: [`Verify ${featureName} input has a character limit or handles very long queries`],
      'edge-case': [`Verify ${featureName} with special characters does not crash`, `Verify ${featureName} with script tags is treated as plain text`],
      boundary:   [`Verify ${featureName} with single character query works`],
      ui:         [`Verify ${featureName} results are paginated or limited appropriately`],
    },
    forms: {
      positive:   [`Verify ${featureName} submits successfully with all valid data`],
      negative:   [`Verify ${featureName} prevents submission when required fields are empty`],
      validation: [`Verify ${featureName} validates field types (email, number, date formats)`],
      boundary:   [`Verify ${featureName} handles maximum-length text in all inputs`],
      'edge-case': [`Verify ${featureName} handles special characters in all text fields`],
      ui:         [`Verify ${featureName} inline error messages are positioned correctly`],
      usability:  [`Verify ${featureName} field tab order follows logical reading order`],
    },
    checkout: {
      positive:   [`Verify ${featureName} completes successfully with valid payment details`],
      negative:   [`Verify ${featureName} rejects an invalid card number`, `Verify ${featureName} rejects expired card`],
      validation: [`Verify ${featureName} validates card number format`, `Verify ${featureName} validates expiry date`],
      'edge-case': [`Verify ${featureName} handles network timeout during payment gracefully`],
      security:   [`Check ${featureName} page is served over HTTPS`, `Check that payment data is not visible in the DOM or network requests as plain text`],
    },
  }

  const genericExamples: Partial<Record<ScenarioCategory, string[]>> = {
    positive:    [`Verify ${featureName} works correctly under normal conditions`],
    negative:    [`Verify ${featureName} handles invalid input gracefully`, `Verify ${featureName} fails gracefully when prerequisites are missing`],
    validation:  [`Verify ${featureName} validates all input fields correctly`],
    boundary:    [`Verify ${featureName} handles minimum and maximum allowed values`],
    'edge-case': [`Verify ${featureName} handles unexpected or unusual inputs`],
    ui:          [`Verify ${featureName} UI is consistent and elements are visible`],
    usability:   [`Verify ${featureName} is easy to use and understand for a first-time user`],
    compatibility: [`Verify ${featureName} works on Chrome, Firefox, and Edge`, `Verify ${featureName} works on mobile viewport`],
    security:    [`Check ${featureName} for input validation to prevent injection`, `Check ${featureName} does not expose sensitive data in URLs or responses`],
    functional:  [`Verify ${featureName} core functionality works end-to-end`],
  }

  const specific = examplesByCategory[featureCategory]?.[cat]
  const examples = specific ?? genericExamples[cat] ?? [`Consider adding ${CATEGORY_LABEL[cat]} tests for ${featureName}`]

  const severityMap: Partial<Record<ScenarioCategory, CoverageGapSeverity>> = {
    positive:    'critical',
    negative:    'critical',
    validation:  'important',
    functional:  'important',
    boundary:    'important',
    'edge-case': 'suggested',
    ui:          'suggested',
    usability:   'suggested',
    security:    'important',
    compatibility: 'suggested',
  }

  return {
    title:           `No ${CATEGORY_LABEL[cat]} tests`,
    description:     `${featureName} has no ${CATEGORY_LABEL[cat].toLowerCase()} test cases. ${descriptionForCategory(cat, featureName)}`,
    severity:        severityMap[cat] ?? 'suggested',
    missingCategory: cat,
    exampleTests:    examples,
  }
}

function descriptionForCategory(cat: ScenarioCategory, featureName: string): string {
  const map: Record<ScenarioCategory, string> = {
    positive:      `Consider adding at least one test that verifies ${featureName} works correctly under normal, expected conditions.`,
    negative:      `Consider adding tests that verify ${featureName} fails gracefully when given invalid, missing, or unexpected inputs.`,
    validation:    `Consider adding tests that verify ${featureName} enforces input rules, formats, and constraints.`,
    boundary:      `Consider adding tests that verify ${featureName} at the minimum and maximum allowed input values.`,
    'edge-case':   `Consider adding tests for unusual or unlikely inputs — empty strings, special characters, very large values, and concurrent actions.`,
    ui:            `Consider adding tests that verify the visual state of ${featureName} — button labels, loading states, error message placement, and responsive layout.`,
    usability:     `Consider reviewing ${featureName} for clarity, accessibility, and ease of use for first-time users.`,
    compatibility: `Consider verifying ${featureName} works consistently across major browsers (Chrome, Firefox, Edge, Safari) and on mobile viewports.`,
    security:      `Consider checking ${featureName} for common security concerns. These are checks to perform, not confirmed vulnerabilities.`,
    functional:    `Consider adding end-to-end functional tests that verify the complete flow of ${featureName}.`,
  }
  return map[cat]
}

// ─── QA suggestion builder ────────────────────────────────────────────────────

const SUGGESTION_TEMPLATES: Record<FeatureCategory, QaSuggestion[]> = {
  authentication: [
    {
      category: 'functional', title: 'Authentication Flow',
      description: 'Verify the complete authentication flow from login to session management.',
      checks: ['Login with valid credentials', 'Verify redirect after login', 'Verify session persists on page refresh', 'Verify logout terminates the session'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Invalid Credential Handling',
      description: 'Verify the system correctly handles all invalid login attempts.',
      checks: ['Wrong password', 'Unregistered email', 'Empty email field', 'Empty password field', 'Both fields empty'],
      coverage: 'none',
    },
    {
      category: 'validation', title: 'Input Validation',
      description: 'Verify all input fields enforce correct formats.',
      checks: ['Invalid email format (no @, no domain)', 'Email exceeding maximum length', 'Password below minimum length', 'Password above maximum length'],
      coverage: 'none',
    },
    {
      category: 'boundary', title: 'Boundary Values',
      description: 'Test inputs at the edges of allowed value ranges.',
      checks: ['Minimum-length valid password', 'Maximum-length valid password (e.g. 128 chars)', 'Maximum-length email address'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Special Character Handling',
      description: 'Verify the form handles unusual inputs without errors.',
      checks: ["Special chars in email: quotes, angle brackets, semicolons", "Special chars in password: null bytes, unicode, emoji", "Copy-pasted password with leading/trailing spaces"],
      coverage: 'none',
    },
    {
      category: 'ui', title: 'Authentication UI States',
      description: 'Verify the UI behaves correctly across all states.',
      checks: ['Password field masks input by default', 'Show/hide password toggle works', 'Submit button shows loading indicator during request', 'Error messages are visible and descriptive', '"Remember me" checkbox state persists'],
      coverage: 'none',
    },
    {
      category: 'security', title: 'Authentication Security Checks',
      description: 'Check for common authentication security concerns. These are checks to perform manually, not confirmed vulnerabilities.',
      checks: ['Check for rate limiting or lockout after multiple failed attempts', 'Verify HTTPS is used on the login page', 'Check session cookie has Secure and HttpOnly flags (browser DevTools)', 'Verify session is invalidated after logout', 'Check login URL is not indexed (robots.txt / noindex meta tag)'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Authentication Accessibility',
      description: 'Verify the login form is accessible to all users.',
      checks: ['All fields have visible labels', 'Error messages are linked to their fields via aria-describedby', 'Form can be completed and submitted using keyboard only', 'Screen reader announces field purpose and error state'],
      coverage: 'none',
    },
    {
      category: 'compatibility', title: 'Cross-Browser / Cross-Device',
      description: 'Verify the login works consistently across environments.',
      checks: ['Chrome (latest)', 'Firefox (latest)', 'Safari (macOS and iOS)', 'Edge (latest)', 'Mobile viewport (375px)'],
      coverage: 'none',
    },
  ],

  registration: [
    {
      category: 'functional', title: 'Registration Flow',
      description: 'Verify new user registration works end-to-end.',
      checks: ['Fill all required fields with valid data', 'Submit form', 'Verify account is created', 'Verify confirmation email is sent (if applicable)', 'Verify new account can log in'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Duplicate and Invalid Registrations',
      description: 'Verify the system rejects invalid registration attempts.',
      checks: ['Register with an already-registered email', 'Register with mismatched password confirmation', 'Submit with all fields empty'],
      coverage: 'none',
    },
    {
      category: 'validation', title: 'Password Strength Enforcement',
      description: 'Verify password complexity rules are enforced.',
      checks: ['Password too short (below minimum)', 'Password missing required character types', 'Password meeting all requirements is accepted'],
      coverage: 'none',
    },
    {
      category: 'security', title: 'Registration Security Checks',
      description: 'Checks for common registration security concerns.',
      checks: ['Check whether error messages reveal if an email is already registered', 'Verify CAPTCHA or bot protection is present (if expected)', 'Check that the confirmation email link expires after use'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Registration Form Accessibility',
      description: 'Verify the registration form is fully accessible.',
      checks: ['All fields labelled correctly', 'Password requirements communicated upfront', 'Keyboard navigable', 'Error state announced by screen reader'],
      coverage: 'none',
    },
  ],

  search: [
    {
      category: 'functional', title: 'Search Core Functionality',
      description: 'Verify the search feature works for typical queries.',
      checks: ['Enter a known-valid query and verify relevant results', 'Verify result count is displayed', 'Click a result and verify navigation'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Search Edge States',
      description: 'Verify the search handles all failure states.',
      checks: ['Search for a term that returns no results — verify empty state message', 'Submit an empty search — verify handled gracefully'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Search Input Edge Cases',
      description: 'Verify the search input handles unusual inputs.',
      checks: ["Special characters: <script>, ', --, &", 'Very long query (500+ characters)', 'Query consisting only of spaces', 'Unicode / emoji in query'],
      coverage: 'none',
    },
    {
      category: 'performance', title: 'Search Performance',
      description: 'Check the search response time under normal conditions.',
      checks: ['Time the search response for a typical query', 'Check whether a loading indicator appears for slow queries', 'Verify the page does not become unresponsive during a search'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Search Accessibility',
      description: 'Verify the search is accessible.',
      checks: ['Search input has a visible label or aria-label', 'Search results are announced to screen reader', 'Keyboard can trigger the search (Enter key)'],
      coverage: 'none',
    },
  ],

  navigation: [
    {
      category: 'functional', title: 'Navigation Link Verification',
      description: 'Verify all navigation links work correctly.',
      checks: ['All menu links navigate to the correct page', 'No broken links (404 responses)', 'Active item is visually highlighted'],
      coverage: 'none',
    },
    {
      category: 'compatibility', title: 'Responsive Navigation',
      description: 'Verify navigation works across device sizes.',
      checks: ['Desktop (1280px+): full menu visible', 'Tablet (768px): menu may collapse', 'Mobile (375px): hamburger menu appears', 'Mobile menu opens, shows all items, and closes on selection'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Navigation Accessibility',
      description: 'Verify navigation is accessible with keyboard and screen reader.',
      checks: ['All links focusable via Tab key', 'Focus indicator is visible', 'Links activated with Enter key', 'Skip navigation link present (if expected)', 'Screen reader announces link destinations'],
      coverage: 'none',
    },
  ],

  forms: [
    {
      category: 'functional', title: 'Form Submission',
      description: 'Verify the form can be submitted with valid data.',
      checks: ['Fill all fields with valid data', 'Submit form', 'Verify success message or state change', 'Verify submitted data is stored correctly'],
      coverage: 'none',
    },
    {
      category: 'validation', title: 'Field Validation',
      description: 'Verify all field-level validation rules are enforced.',
      checks: ['Required fields cannot be empty on submit', 'Email fields reject invalid formats', 'Number fields reject non-numeric input', 'Date fields reject invalid dates'],
      coverage: 'none',
    },
    {
      category: 'ui', title: 'Form UI States',
      description: 'Verify the form UI handles all states correctly.',
      checks: ['Inline error messages appear adjacent to their field', 'Error messages are cleared when the field is corrected', 'Submit button shows loading state during submission', 'Success feedback is shown after successful submission'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Form Accessibility',
      description: 'Verify the form is fully accessible.',
      checks: ['All inputs have associated labels', 'Error messages are linked via aria-describedby', 'Form is fully operable by keyboard alone', 'Required fields are indicated both visually and with aria-required'],
      coverage: 'none',
    },
  ],

  checkout: [
    {
      category: 'functional', title: 'Checkout Flow',
      description: 'Verify the complete checkout flow works end-to-end.',
      checks: ['Add items to cart', 'Proceed to checkout', 'Fill valid payment and shipping details', 'Confirm order', 'Verify order confirmation page'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Invalid Payment Handling',
      description: 'Verify the checkout handles payment failures correctly.',
      checks: ['Invalid card number', 'Expired card', 'Insufficient funds (test card)', 'Missing CVV'],
      coverage: 'none',
    },
    {
      category: 'security', title: 'Payment Security Checks',
      description: 'Check for common payment security concerns.',
      checks: ['Checkout page served over HTTPS', 'Card number is masked after entry', 'Card data not visible in DOM or network requests as plain text', 'PCI-DSS compliance markers present (if expected)'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Checkout Edge Cases',
      description: 'Test the checkout under unusual conditions.',
      checks: ['Complete checkout with the cart containing only 1 item', 'Complete checkout with maximum allowed number of items', 'Apply a valid promo code', 'Apply an invalid/expired promo code'],
      coverage: 'none',
    },
  ],

  'shopping-cart': [
    {
      category: 'functional', title: 'Cart Core Operations',
      description: 'Verify all core cart operations work.',
      checks: ['Add an item to the cart', 'Verify item appears with correct quantity and price', 'Update item quantity', 'Remove an item', 'Verify cart total updates after each operation'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Cart Edge Cases',
      description: 'Test the cart under unusual conditions.',
      checks: ['Add the same item multiple times', 'Set item quantity to 0 (expect removal or error)', 'View empty cart state', 'Verify cart persists after browser refresh (if expected)'],
      coverage: 'none',
    },
  ],

  product: [
    {
      category: 'functional', title: 'Product Listing & Detail',
      description: 'Verify products display correctly.',
      checks: ['Product listing page shows all products', 'Each product shows name, price, and image', 'Clicking a product navigates to the detail page', 'Detail page shows full description and specifications'],
      coverage: 'none',
    },
    {
      category: 'ui', title: 'Product Image Quality',
      description: 'Verify product images load and display correctly.',
      checks: ['No broken image icons', 'Images have alt text', 'Images are appropriately sized for the layout', 'Zoom or gallery functionality works (if present)'],
      coverage: 'none',
    },
  ],

  profile: [
    {
      category: 'functional', title: 'Profile View and Edit',
      description: 'Verify profile management works correctly.',
      checks: ['View profile page shows correct user data', 'Edit profile fields and save', 'Changes persist after page reload', 'Cancel edit discards changes'],
      coverage: 'none',
    },
    {
      category: 'validation', title: 'Profile Field Validation',
      description: 'Verify profile edit form validates inputs.',
      checks: ['Invalid email format rejected', 'Required fields cannot be cleared', 'Maximum field lengths enforced'],
      coverage: 'none',
    },
    {
      category: 'security', title: 'Profile Privacy Checks',
      description: 'Check that profile data is appropriately protected.',
      checks: ['Cannot view another user\'s profile by ID-guessing the URL (if applicable)', 'Profile edit requires authentication', 'Password change requires current password confirmation'],
      coverage: 'none',
    },
  ],

  settings: [
    {
      category: 'functional', title: 'Settings Persistence',
      description: 'Verify settings can be changed and saved.',
      checks: ['Change a setting and save', 'Reload the page — verify the change persisted', 'Log out and back in — verify the change still persisted'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Settings Edge Cases',
      description: 'Test settings under unusual conditions.',
      checks: ['Enable a setting that conflicts with another (if applicable)', 'Reset all settings to defaults (if the option exists)', 'Make changes and navigate away without saving — verify discard prompt or silent discard'],
      coverage: 'none',
    },
  ],

  'file-upload': [
    {
      category: 'functional', title: 'File Upload Success',
      description: 'Verify valid files can be uploaded.',
      checks: ['Upload a valid file within size and type limits', 'Verify upload progress indicator (if present)', 'Verify success message and accessible file after upload'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Invalid File Rejection',
      description: 'Verify invalid files are rejected.',
      checks: ['Oversized file — verify clear error with size limit stated', 'Disallowed file type — verify error with allowed types listed'],
      coverage: 'none',
    },
    {
      category: 'security', title: 'File Upload Security Checks',
      description: 'Check for common file upload security concerns.',
      checks: ['Verify server-side validation rejects files with correct extension but wrong content', 'Verify uploaded files are not executable/served from a public directory', 'Verify the upload endpoint is authenticated (unauthenticated uploads rejected)'],
      coverage: 'none',
    },
  ],

  tables: [
    {
      category: 'functional', title: 'Table Data Integrity',
      description: 'Verify the table renders correct data.',
      checks: ['All columns are present with correct headers', 'Row data matches the expected data source', 'Empty state message shown when no records exist'],
      coverage: 'none',
    },
    {
      category: 'ui', title: 'Table Sorting and Pagination',
      description: 'Verify table controls work correctly.',
      checks: ['Sortable columns sort correctly (ascending and descending)', 'Pagination controls load the correct page', 'Row count per page setting works (if present)'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Table Accessibility',
      description: 'Verify the table is accessible.',
      checks: ['Table has a <caption> or aria-label', 'Column headers use <th> with scope attribute', 'Sortable columns announce sort direction to screen reader'],
      coverage: 'none',
    },
  ],

  filtering: [
    {
      category: 'functional', title: 'Filter Application',
      description: 'Verify filters reduce the result set correctly.',
      checks: ['Apply one filter — verify only matching items are shown', 'Apply two filters simultaneously — verify results satisfy both', 'Clear all filters — verify full result set is restored'],
      coverage: 'none',
    },
    {
      category: 'edge-case', title: 'Filter Edge Cases',
      description: 'Test filters under unusual conditions.',
      checks: ['Apply a filter combination that returns zero results — verify empty state', 'Apply a filter, navigate away, return — verify filter state is preserved (if expected)'],
      coverage: 'none',
    },
  ],

  sorting: [
    {
      category: 'functional', title: 'Sort Order Verification',
      description: 'Verify sorting produces correctly ordered results.',
      checks: ['Sort ascending — verify A→Z or lowest→highest', 'Sort descending — verify Z→A or highest→lowest', 'Verify the sort indicator (arrow/icon) reflects current sort direction', 'Verify the default sort order on page load'],
      coverage: 'none',
    },
  ],

  pagination: [
    {
      category: 'functional', title: 'Pagination Controls',
      description: 'Verify pagination navigates correctly.',
      checks: ['Next page button loads next items', 'Previous page button loads previous items', 'Last page disables "Next" button', 'First page disables "Previous" button', 'Page number input navigates to the correct page'],
      coverage: 'none',
    },
    {
      category: 'boundary', title: 'Pagination Boundaries',
      description: 'Verify pagination behaves correctly at boundaries.',
      checks: ['Navigate to last page — verify "Next" is disabled', 'Navigate to first page — verify "Previous" is disabled', 'Attempt to navigate beyond last page — verify handled gracefully'],
      coverage: 'none',
    },
  ],

  other: [
    {
      category: 'functional', title: 'Feature Core Functionality',
      description: 'Verify the feature works correctly under normal conditions.',
      checks: ['Verify the primary action succeeds with valid input', 'Verify the expected outcome is produced', 'Verify no error messages appear for valid usage'],
      coverage: 'none',
    },
    {
      category: 'negative', title: 'Error Handling',
      description: 'Verify the feature handles failures gracefully.',
      checks: ['Verify invalid input is rejected with a clear message', 'Verify the feature does not crash on unexpected input', 'Verify error states can be recovered from'],
      coverage: 'none',
    },
    {
      category: 'accessibility', title: 'Accessibility Checklist',
      description: 'Verify the feature is accessible.',
      checks: ['All interactive elements are keyboard focusable', 'Focus indicators are visible', 'All images have alt text', 'Colour is not the only means of conveying information', 'Minimum text contrast ratio of 4.5:1 (WCAG AA)'],
      coverage: 'none',
    },
    {
      category: 'compatibility', title: 'Browser and Device Compatibility',
      description: 'Verify the feature works across browsers and devices.',
      checks: ['Chrome (latest)', 'Firefox (latest)', 'Edge (latest)', 'Safari (if applicable)', 'Mobile viewport at 375px width'],
      coverage: 'none',
    },
  ],
}

function buildSuggestionsForFeature(
  featureCategory: FeatureCategory,
  featureName: string,
  coveredCategories: ScenarioCategory[],
): QaSuggestion[] {
  const templates = SUGGESTION_TEMPLATES[featureCategory] ?? SUGGESTION_TEMPLATES['other']
  const covSet = new Set(coveredCategories)

  return templates.map((tmpl): QaSuggestion => {
    // Map suggestion category to scenario category for coverage check
    const scenarioCatMap: Partial<Record<SuggestionCategory, ScenarioCategory>> = {
      functional:    'functional',
      ui:            'ui',
      validation:    'validation',
      negative:      'negative',
      boundary:      'boundary',
      'edge-case':   'edge-case',
      compatibility: 'compatibility',
      security:      'security',
    }
    const scCat = scenarioCatMap[tmpl.category]
    const covered = scCat ? covSet.has(scCat) : false

    return {
      ...tmpl,
      title:    tmpl.title.replace(/\bfeature\b/gi, featureName),
      coverage: covered ? 'partial' : 'none',
    }
  })
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Analyses coverage for a set of detected features against existing test cases
 * and scenarios, returning per-feature gap analysis and QA suggestions.
 */
export function analyseCoverage(
  features: DetectedFeature[],
  testCases: TestCase[],
  _scenarios: TestScenario[],   // reserved for future expansion
): CoverageAnalysisResult {
  const analysedAt = new Date().toISOString()

  const featureAnalyses: FeatureCoverageAnalysis[] = features.map((feature) => {
    // All test cases linked to this feature
    const featureCases = testCases.filter(
      (tc) => tc.featureId === feature.id || tc.featureName === feature.name,
    )

    // Which scenario categories are covered
    const coveredCategories = Array.from(
      new Set(featureCases.map((tc) => tc.testType as ScenarioCategory)),
    )
    const coveredSet = new Set(coveredCategories)

    // Missing categories
    const missingCategories = ALL_SCENARIO_CATEGORIES.filter(
      (cat) => !coveredSet.has(cat),
    )

    // Build gaps only for essential + recommended missing categories
    const importantMissing = missingCategories.filter(
      (cat) => ESSENTIAL_CATEGORIES.includes(cat) || RECOMMENDED_CATEGORIES.includes(cat),
    )
    const gaps: CoverageGap[] = importantMissing.map((cat) =>
      gapForMissingCategory(cat, feature.name, feature.category),
    )

    // Detect near-duplicates
    const potentialDuplicates = detectDuplicates(featureCases)

    // Coverage score
    const coverageScore = featureCases.length === 0
      ? 0
      : scoreFromCategories(coveredCategories)

    // Suggestions
    const suggestions = buildSuggestionsForFeature(
      feature.category,
      feature.name,
      coveredCategories,
    )

    return {
      featureId:    feature.id,
      featureName:  feature.name,
      featureCategory: feature.category,
      testCaseCount: featureCases.length,
      coveredCategories,
      missingCategories,
      gaps,
      suggestions,
      potentialDuplicates,
      coverageScore,
      existingCoverageNote: buildExistingNote(coveredCategories, feature.name),
    }
  })

  // Overall stats
  const untestedFeatures = features.filter(
    (f) => !featureAnalyses.find((a) => a.featureId === f.id && a.testCaseCount > 0),
  )

  const positivesOnlyFeatures = featureAnalyses
    .filter((a) => {
      if (a.testCaseCount === 0) return false
      return a.coveredCategories.includes('positive') &&
        !a.coveredCategories.includes('negative') &&
        !a.coveredCategories.includes('validation')
    })
    .map((a) => a.featureName)

  const healthyFeatures = featureAnalyses.filter(
    (a) => a.coverageScore >= 50,
  ).length
  const overallHealthScore = features.length === 0
    ? 0
    : Math.round((healthyFeatures / features.length) * 100)

  const totalCases = testCases.length
  const gaps  = featureAnalyses.reduce((s, a) => s + a.gaps.length, 0)
  const dupes = featureAnalyses.reduce((s, a) => s + a.potentialDuplicates.length, 0)

  const summary = [
    `${features.length} feature${features.length !== 1 ? 's' : ''} analysed.`,
    totalCases > 0
      ? `${totalCases} test case${totalCases !== 1 ? 's' : ''} found.`
      : 'No test cases yet.',
    untestedFeatures.length > 0
      ? `${untestedFeatures.length} feature${untestedFeatures.length !== 1 ? 's have' : ' has'} no test cases.`
      : '',
    gaps > 0
      ? `${gaps} coverage gap${gaps !== 1 ? 's' : ''} identified.`
      : 'Essential coverage is present for all features.',
    dupes > 0
      ? `${dupes} potential duplicate test case group${dupes !== 1 ? 's' : ''} found.`
      : '',
  ].filter(Boolean).join(' ')

  return {
    analysedAt,
    features: featureAnalyses,
    untestedFeatures,
    positivesOnlyFeatures,
    overallHealthScore,
    summary,
  }
}

/**
 * featureDetectionService.ts
 *
 * Rule-based engine that transforms a raw AnalysisResult (pages, forms,
 * interactive element counts) into a list of meaningful QA-testable features.
 *
 * Design principles:
 *  - Every feature must be backed by concrete evidence from the DOM.
 *  - Nothing is assumed or invented. If evidence is weak, confidence is
 *    labelled "potential" so the tester can decide.
 *  - Rules are declarative objects — adding a new feature is one entry.
 *  - Duplicate / redundant features are merged (e.g. two auth-related forms
 *    don't produce two "Login" features).
 */

import type {
  AnalysisResult,
  DetectedForm,
  DetectedPage,
  DetectedFeature,
  FeatureCategory,
  FeatureConfidence,
  FeatureEvidence,
  FeaturesSnapshot,
} from '../types/analyzer'

// ─── Internal builder type ────────────────────────────────────────────────────

interface FeatureBuilder {
  id: string
  name: string
  category: FeatureCategory
  confidence: FeatureConfidence
  possibleActions: string[]
  evidence: FeatureEvidence[]
  sourceUrl: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Case-insensitive test of any text against a regex. */
function matches(text: string | null | undefined, re: RegExp): boolean {
  return re.test(text ?? '')
}

/**
 * Tests a form's label, field names, field labels, and field placeholders
 * against a regex. Useful for detecting what a form is for.
 */
function formMatches(form: DetectedForm, re: RegExp): boolean {
  if (matches(form.label, re)) return true
  return form.fields.some(
    (f) =>
      matches(f.name, re) ||
      matches(f.label, re) ||
      matches(f.placeholder, re) ||
      matches(f.id, re),
  )
}

/** Returns true if a form has at least one field of one of the given types. */
function formHasFieldType(form: DetectedForm, ...types: string[]): boolean {
  return form.fields.some((f) => types.includes(f.type))
}

/** Returns true if any page URL or label matches the regex. */
function hasPage(pages: DetectedPage[], re: RegExp): DetectedPage | undefined {
  return pages.find((p) => re.test(p.url) || re.test(p.label))
}

/** Upgrades confidence: confirmed > likely > potential. */
function maxConfidence(
  a: FeatureConfidence,
  b: FeatureConfidence,
): FeatureConfidence {
  const rank: Record<FeatureConfidence, number> = {
    confirmed: 2,
    likely: 1,
    potential: 0,
  }
  return rank[a] >= rank[b] ? a : b
}

// ─── Rule definitions ─────────────────────────────────────────────────────────
//
// Each rule is a function that inspects AnalysisResult and optionally emits
// one FeatureBuilder (or undefined if no evidence found).

type RuleFn = (result: AnalysisResult) => FeatureBuilder | undefined

// ── Authentication ──────────────────────────────────────────────────────────

const detectLogin: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []
  let confidence: FeatureConfidence = 'potential'

  // Strong signal: a form with a password field
  const loginForm = result.forms.find(
    (f) =>
      formHasFieldType(f, 'password') &&
      (formMatches(f, /login|sign.?in|log.?in/i) || f.fields.length <= 4),
  )
  if (loginForm) {
    evidence.push({
      description: `Form "${loginForm.label}" contains a password field`,
      source: 'form',
    })
    confidence = 'confirmed'
  }

  // Weak signal: a password field anywhere on the page (outside known forms)
  if (result.interactiveElements.passwordFields > 0 && !loginForm) {
    evidence.push({
      description: `${result.interactiveElements.passwordFields} password field(s) detected on page`,
      source: 'element-count',
    })
    confidence = 'likely'
  }

  // Weak signal: a page link labelled "login / sign in"
  const loginPage = hasPage(result.pages, /login|sign.?in|log.?in/i)
  if (loginPage) {
    evidence.push({
      description: `Link to login page found: "${loginPage.label}"`,
      source: 'page-link',
    })
    confidence = loginForm ? 'confirmed' : maxConfidence(confidence, 'likely')
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'authentication_login',
    name: 'Login',
    category: 'authentication',
    confidence,
    possibleActions: [
      'Enter valid email / username',
      'Enter valid password',
      'Submit login form',
      'Verify successful login redirects',
      'Attempt login with invalid credentials',
      'Attempt login with empty fields',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ──────────────────────────────────────────────────────────────────────────────

const detectRegistration: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []
  let confidence: FeatureConfidence = 'potential'

  const regForm = result.forms.find((f) =>
    formMatches(f, /register|sign.?up|create.account|new.account/i) ||
    (formHasFieldType(f, 'password') &&
      formMatches(f, /confirm|repeat|re.?enter|verify/i)),
  )
  if (regForm) {
    evidence.push({
      description: `Form "${regForm.label}" matches registration pattern`,
      source: 'form',
    })
    confidence = 'confirmed'
  }

  const regPage = hasPage(result.pages, /register|sign.?up|create.?account/i)
  if (regPage) {
    evidence.push({
      description: `Link to registration page: "${regPage.label}"`,
      source: 'page-link',
    })
    confidence = regForm ? 'confirmed' : maxConfidence(confidence, 'likely')
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'registration_0',
    name: 'Registration',
    category: 'registration',
    confidence,
    possibleActions: [
      'Fill in all required registration fields',
      'Submit registration form with valid data',
      'Attempt registration with duplicate email',
      'Attempt registration with mismatched passwords',
      'Verify confirmation email is sent',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ──────────────────────────────────────────────────────────────────────────────

const detectPasswordReset: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []

  const resetForm = result.forms.find((f) =>
    formMatches(f, /forgot|reset.?password|recover/i),
  )
  if (resetForm) {
    evidence.push({
      description: `Form "${resetForm.label}" matches password reset pattern`,
      source: 'form',
    })
  }

  const resetPage = hasPage(result.pages, /forgot|reset.?password|recover/i)
  if (resetPage) {
    evidence.push({
      description: `Link to password reset page: "${resetPage.label}"`,
      source: 'page-link',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'authentication_password_reset',
    name: 'Password Reset',
    category: 'authentication',
    confidence: evidence.length >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Enter registered email to request reset',
      'Submit reset request with unregistered email',
      'Verify reset email is received',
      'Use reset link to set new password',
      'Attempt to reuse old password',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ──────────────────────────────────────────────────────────────────────────────

const detectLogout: RuleFn = (result) => {
  const logoutPage = hasPage(result.pages, /logout|log.?out|sign.?out/i)
  if (!logoutPage) return undefined

  return {
    id: 'authentication_logout',
    name: 'Logout',
    category: 'authentication',
    confidence: 'likely',
    possibleActions: [
      'Click logout button / link',
      'Verify session is terminated',
      'Verify redirect to login or home page',
      'Verify protected pages are inaccessible after logout',
    ],
    evidence: [
      {
        description: `Logout link found: "${logoutPage.label}"`,
        source: 'page-link',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Profile ─────────────────────────────────────────────────────────────────

const detectProfile: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []

  const profilePage = hasPage(result.pages, /profile|my.account|account.settings/i)
  if (profilePage) {
    evidence.push({
      description: `Profile page link: "${profilePage.label}"`,
      source: 'page-link',
    })
  }

  const profileForm = result.forms.find((f) =>
    formMatches(f, /profile|bio|about.me|personal.info|display.name/i),
  )
  if (profileForm) {
    evidence.push({
      description: `Form "${profileForm.label}" matches profile edit pattern`,
      source: 'form',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'profile_0',
    name: 'Profile Management',
    category: 'profile',
    confidence: evidence.length >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'View user profile',
      'Edit profile details',
      'Save profile changes',
      'Verify validation on required fields',
      'Upload profile picture (if applicable)',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Search ──────────────────────────────────────────────────────────────────

const detectSearch: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []
  let confidence: FeatureConfidence = 'potential'

  // A form or input labelled "search"
  const searchForm = result.forms.find((f) =>
    formMatches(f, /search|find|query/i),
  )
  if (searchForm) {
    evidence.push({
      description: `Form "${searchForm.label}" matches search pattern`,
      source: 'form',
    })
    confidence = 'confirmed'
  }

  const searchPage = hasPage(result.pages, /search|find|results/i)
  if (searchPage) {
    evidence.push({
      description: `Search results page link: "${searchPage.label}"`,
      source: 'page-link',
    })
    confidence = maxConfidence(confidence, 'likely')
  }

  // A text input + button near each other is weak evidence of search
  if (
    result.interactiveElements.textInputs > 0 &&
    result.interactiveElements.buttons > 0 &&
    !searchForm
  ) {
    evidence.push({
      description: `Text input and button(s) found — possible search bar`,
      source: 'element-count',
    })
    // Don't upgrade confidence on this alone
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'search_0',
    name: 'Search',
    category: 'search',
    confidence,
    possibleActions: [
      'Enter a valid search query',
      'Submit search and verify results',
      'Search with empty query',
      'Search with special characters',
      'Verify no results state',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Filtering & Sorting ─────────────────────────────────────────────────────

const detectFiltering: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []

  const filterForm = result.forms.find((f) =>
    formMatches(f, /filter|refine|narrow/i),
  )
  if (filterForm) {
    evidence.push({
      description: `Form "${filterForm.label}" matches filter pattern`,
      source: 'form',
    })
  }

  // Multiple dropdowns or checkboxes are a strong signal for filtering UI
  if (result.interactiveElements.dropdowns >= 2) {
    evidence.push({
      description: `${result.interactiveElements.dropdowns} dropdowns detected — potential filter controls`,
      source: 'element-count',
    })
  }
  if (result.interactiveElements.checkboxes >= 3) {
    evidence.push({
      description: `${result.interactiveElements.checkboxes} checkboxes detected — potential filter options`,
      source: 'element-count',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'filtering_0',
    name: 'Filtering',
    category: 'filtering',
    confidence: evidence.length >= 2 ? 'likely' : 'potential',
    possibleActions: [
      'Apply a single filter',
      'Apply multiple filters simultaneously',
      'Clear all filters',
      'Verify results update when filters change',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

const detectSorting: RuleFn = (result) => {
  const sortForm = result.forms.find((f) =>
    formMatches(f, /sort|order.by|order by/i),
  )
  const evidence: FeatureEvidence[] = []

  if (sortForm) {
    evidence.push({
      description: `Form "${sortForm.label}" matches sort pattern`,
      source: 'form',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'sorting_0',
    name: 'Sorting',
    category: 'sorting',
    confidence: 'likely',
    possibleActions: [
      'Sort by each available option',
      'Verify sort order is applied correctly',
      'Verify default sort order',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Navigation ──────────────────────────────────────────────────────────────

const detectNavigation: RuleFn = (result) => {
  if (result.interactiveElements.navigationMenus === 0) return undefined

  return {
    id: 'navigation_0',
    name: 'Navigation',
    category: 'navigation',
    confidence: result.interactiveElements.navigationMenus >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Verify all navigation links are functional',
      'Verify active/current page is highlighted',
      'Test navigation on mobile viewport',
      'Verify navigation is accessible by keyboard',
    ],
    evidence: [
      {
        description: `${result.interactiveElements.navigationMenus} navigation menu(s) detected`,
        source: 'element-count',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Forms (generic) ─────────────────────────────────────────────────────────

const detectGenericForms: RuleFn = (result) => {
  // Only emit a generic "Forms" feature if there are forms not already
  // claimed by a more specific rule. We use a heuristic: if there are
  // forms with >= 2 fields and no password field, they're generic forms.
  const genericForms = result.forms.filter(
    (f) =>
      f.fieldCount >= 2 &&
      !formHasFieldType(f, 'password') &&
      !formMatches(f, /login|sign.?in|register|sign.?up|search|filter|sort|checkout|payment/i),
  )

  if (genericForms.length === 0) return undefined

  return {
    id: 'forms_0',
    name: 'Form Submission',
    category: 'forms',
    confidence: genericForms.length >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Submit form with all valid data',
      'Submit form with required fields empty',
      'Verify validation error messages',
      'Verify success feedback after submission',
    ],
    evidence: genericForms.map((f) => ({
      description: `Form "${f.label}" (${f.fieldCount} fields)`,
      source: 'form' as const,
    })),
    sourceUrl: result.url,
  }
}

// ─── File Upload ─────────────────────────────────────────────────────────────

const detectFileUpload: RuleFn = (result) => {
  const uploadForm = result.forms.find((f) => formHasFieldType(f, 'file'))
  if (!uploadForm) return undefined

  return {
    id: 'file_upload_0',
    name: 'File Upload',
    category: 'file-upload',
    confidence: 'confirmed',
    possibleActions: [
      'Upload a valid file within size limits',
      'Upload a file exceeding the size limit',
      'Upload a disallowed file type',
      'Verify uploaded file is accessible',
      'Delete an uploaded file',
    ],
    evidence: [
      {
        description: `File input found in form "${uploadForm.label}"`,
        source: 'form',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Tables ──────────────────────────────────────────────────────────────────

const detectTables: RuleFn = (result) => {
  if (result.interactiveElements.tables === 0) return undefined

  return {
    id: 'tables_0',
    name: 'Data Tables',
    category: 'tables',
    confidence: result.interactiveElements.tables >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Verify table renders correct data',
      'Verify column headers are labelled',
      'Sort by a column header (if sortable)',
      'Verify empty state when no data',
    ],
    evidence: [
      {
        description: `${result.interactiveElements.tables} table(s) detected`,
        source: 'element-count',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Pagination ───────────────────────────────────────────────────────────────

const detectPagination: RuleFn = (result) => {
  const paginationPage = hasPage(result.pages, /page=\d|\/page\/\d|pagination/i)
  if (!paginationPage) return undefined

  return {
    id: 'pagination_0',
    name: 'Pagination',
    category: 'pagination',
    confidence: 'likely',
    possibleActions: [
      'Navigate to the next page',
      'Navigate to the last page',
      'Navigate to a specific page number',
      'Verify URL updates with page number',
    ],
    evidence: [
      {
        description: `Pagination link found: "${paginationPage.label}"`,
        source: 'page-link',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Product ─────────────────────────────────────────────────────────────────

const detectProduct: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []

  const productPage = hasPage(result.pages, /product|item|catalog|shop|store/i)
  if (productPage) {
    evidence.push({
      description: `Product/catalog page link: "${productPage.label}"`,
      source: 'page-link',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'product_0',
    name: 'Product Listing',
    category: 'product',
    confidence: 'likely',
    possibleActions: [
      'View product listing page',
      'Click a product to view details',
      'Verify product name, price, and image display',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Shopping Cart ───────────────────────────────────────────────────────────

const detectCart: RuleFn = (result) => {
  const cartPage = hasPage(result.pages, /cart|basket|bag/i)
  const cartForm = result.forms.find((f) =>
    formMatches(f, /cart|add.to.cart|quantity/i),
  )
  const evidence: FeatureEvidence[] = []

  if (cartPage) evidence.push({ description: `Cart page link: "${cartPage.label}"`, source: 'page-link' })
  if (cartForm) evidence.push({ description: `Form "${cartForm.label}" matches cart pattern`, source: 'form' })
  if (evidence.length === 0) return undefined

  return {
    id: 'shopping_cart_0',
    name: 'Shopping Cart',
    category: 'shopping-cart',
    confidence: evidence.length >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Add an item to the cart',
      'View cart contents',
      'Update item quantity',
      'Remove an item from the cart',
      'Verify cart total updates correctly',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Checkout ────────────────────────────────────────────────────────────────

const detectCheckout: RuleFn = (result) => {
  const evidence: FeatureEvidence[] = []

  const checkoutForm = result.forms.find((f) =>
    formMatches(f, /checkout|payment|billing|shipping|order/i),
  )
  if (checkoutForm) {
    evidence.push({
      description: `Form "${checkoutForm.label}" matches checkout/payment pattern`,
      source: 'form',
    })
  }

  const checkoutPage = hasPage(result.pages, /checkout|payment|order/i)
  if (checkoutPage) {
    evidence.push({
      description: `Checkout page link: "${checkoutPage.label}"`,
      source: 'page-link',
    })
  }

  if (evidence.length === 0) return undefined

  return {
    id: 'checkout_0',
    name: 'Checkout',
    category: 'checkout',
    confidence: evidence.length >= 2 ? 'confirmed' : 'likely',
    possibleActions: [
      'Complete checkout with valid payment info',
      'Verify order summary before confirming',
      'Attempt checkout with invalid card details',
      'Apply a promo/coupon code',
      'Verify order confirmation page',
    ],
    evidence,
    sourceUrl: result.url,
  }
}

// ─── Settings ────────────────────────────────────────────────────────────────

const detectSettings: RuleFn = (result) => {
  const settingsPage = hasPage(result.pages, /setting|preference|config/i)
  if (!settingsPage) return undefined

  return {
    id: 'settings_0',
    name: 'Settings',
    category: 'settings',
    confidence: 'likely',
    possibleActions: [
      'Navigate to settings page',
      'Update a setting and save',
      'Verify setting persists after page reload',
      'Verify validation on settings fields',
    ],
    evidence: [
      {
        description: `Settings page link: "${settingsPage.label}"`,
        source: 'page-link',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── Modals ───────────────────────────────────────────────────────────────────

const detectModals: RuleFn = (result) => {
  if (result.interactiveElements.modals === 0) return undefined

  return {
    id: 'forms_modals',
    name: 'Modal Dialogs',
    category: 'forms',
    confidence: 'likely',
    possibleActions: [
      'Trigger modal to open',
      'Close modal via close button',
      'Close modal by clicking outside',
      'Close modal with Escape key',
      'Verify focus is trapped inside modal',
    ],
    evidence: [
      {
        description: `${result.interactiveElements.modals} modal/dialog element(s) detected`,
        source: 'element-count',
      },
    ],
    sourceUrl: result.url,
  }
}

// ─── URL-path rules (SPA fallback) ───────────────────────────────────────────
//
// These rules fire when the page is a SPA and the DOM is empty.
// They check `result.urlPathHints` (segments from the URL itself) and
// `result.pageTitle` for keywords, which are available even when there are
// no DOM elements to inspect.
//
// The URL the tester entered is the strongest signal available: if someone
// navigates to /login, the Login feature almost certainly exists.

/** Test a string against the URL path hints + page title + URL itself */
function hintMatches(result: AnalysisResult, re: RegExp): boolean {
  const corpus = [
    result.url,
    result.pageTitle,
    ...result.urlPathHints,
  ].join(' ')
  return re.test(corpus)
}

const detectLoginFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /login|sign.?in|log.?in|auth/i)) return undefined

  return {
    id: 'authentication_login',
    name: 'Login',
    category: 'authentication',
    confidence: 'likely',
    possibleActions: [
      'Enter valid email / username',
      'Enter valid password',
      'Submit login form',
      'Verify successful login redirects',
      'Attempt login with invalid credentials',
      'Attempt login with empty fields',
    ],
    evidence: [{
      description: `URL path or page title contains login/sign-in keyword: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectRegistrationFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /register|sign.?up|signup|create.?account/i)) return undefined

  return {
    id: 'registration_0',
    name: 'Registration',
    category: 'registration',
    confidence: 'likely',
    possibleActions: [
      'Fill in all required registration fields',
      'Submit registration form with valid data',
      'Attempt registration with duplicate email',
      'Attempt registration with mismatched passwords',
      'Verify confirmation email is sent',
    ],
    evidence: [{
      description: `URL path or page title contains register/sign-up keyword: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectPasswordResetFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /forgot|reset.?password|recover/i)) return undefined

  return {
    id: 'authentication_password_reset',
    name: 'Password Reset',
    category: 'authentication',
    confidence: 'likely',
    possibleActions: [
      'Enter registered email to request reset',
      'Submit reset request with unregistered email',
      'Verify reset email is received',
      'Use reset link to set new password',
      'Attempt to reuse old password',
    ],
    evidence: [{
      description: `URL path or page title contains forgot/reset keyword: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectDashboardFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /dashboard|overview|home|app/i)) return undefined

  return {
    id: 'navigation_dashboard',
    name: 'Dashboard',
    category: 'navigation',
    confidence: 'likely',
    possibleActions: [
      'Verify dashboard loads after login',
      'Verify key metrics or widgets are displayed',
      'Verify navigation links are accessible from dashboard',
    ],
    evidence: [{
      description: `URL path or page title suggests a dashboard: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectProfileFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /profile|account|me\b|user/i)) return undefined

  return {
    id: 'profile_0',
    name: 'Profile Management',
    category: 'profile',
    confidence: 'likely',
    possibleActions: [
      'View user profile',
      'Edit profile details',
      'Save profile changes',
      'Verify validation on required fields',
    ],
    evidence: [{
      description: `URL path or page title suggests a profile page: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectSettingsFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /setting|preference|config/i)) return undefined

  return {
    id: 'settings_0',
    name: 'Settings',
    category: 'settings',
    confidence: 'likely',
    possibleActions: [
      'Navigate to settings page',
      'Update a setting and save',
      'Verify setting persists after page reload',
      'Verify validation on settings fields',
    ],
    evidence: [{
      description: `URL path or page title suggests a settings page: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectSearchFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /search|find|query|results/i)) return undefined

  return {
    id: 'search_0',
    name: 'Search',
    category: 'search',
    confidence: 'likely',
    possibleActions: [
      'Enter a valid search query',
      'Submit search and verify results',
      'Search with empty query',
      'Search with special characters',
      'Verify no results state',
    ],
    evidence: [{
      description: `URL path or page title suggests search functionality: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectProductFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /product|item|catalog|shop|store|listing/i)) return undefined

  return {
    id: 'product_0',
    name: 'Product Listing',
    category: 'product',
    confidence: 'likely',
    possibleActions: [
      'View product listing page',
      'Click a product to view details',
      'Verify product name, price, and image display',
    ],
    evidence: [{
      description: `URL path or page title suggests product/shop page: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const detectCheckoutFromUrl: RuleFn = (result) => {
  if (!hintMatches(result, /checkout|cart|order|payment|billing/i)) return undefined

  return {
    id: 'checkout_0',
    name: 'Checkout',
    category: 'checkout',
    confidence: 'likely',
    possibleActions: [
      'Complete checkout with valid payment info',
      'Verify order summary before confirming',
      'Attempt checkout with invalid card details',
      'Apply a promo/coupon code',
      'Verify order confirmation page',
    ],
    evidence: [{
      description: `URL path or page title suggests checkout/payment page: "${result.url}"`,
      source: 'page-title',
    }],
    sourceUrl: result.url,
  }
}

const URL_PATH_RULES: RuleFn[] = [
  detectLoginFromUrl,
  detectRegistrationFromUrl,
  detectPasswordResetFromUrl,
  detectDashboardFromUrl,
  detectProfileFromUrl,
  detectSettingsFromUrl,
  detectSearchFromUrl,
  detectProductFromUrl,
  detectCheckoutFromUrl,
]

const ALL_RULES: RuleFn[] = [
  detectLogin,
  detectRegistration,
  detectPasswordReset,
  detectLogout,
  detectProfile,
  detectSearch,
  detectFiltering,
  detectSorting,
  detectNavigation,
  detectGenericForms,
  detectFileUpload,
  detectTables,
  detectPagination,
  detectProduct,
  detectCart,
  detectCheckout,
  detectSettings,
  detectModals,
]

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Runs all detection rules against `result` and returns a deduplicated,
 * confidence-sorted list of features.
 *
 * Strategy:
 *  1. Run DOM-based rules (ALL_RULES) first.
 *  2. If the page is a SPA and DOM rules found nothing, run URL_PATH_RULES
 *     as a fallback so tester gets useful output for React/Next/Vue apps.
 *  3. If URL-path rules also found nothing, still run them as supplementary
 *     evidence to complement any DOM findings (they merge by ID).
 */
export function detectFeatures(result: AnalysisResult): DetectedFeature[] {
  const timestamp = result.analyzedAt
  const seen = new Map<string, FeatureBuilder>()

  function applyRule(rule: RuleFn) {
    const builder = rule(result)
    if (!builder) return
    const existing = seen.get(builder.id)
    if (existing) {
      existing.confidence = maxConfidence(existing.confidence, builder.confidence)
      for (const ev of builder.evidence) {
        if (!existing.evidence.some((e) => e.description === ev.description)) {
          existing.evidence.push(ev)
        }
      }
    } else {
      seen.set(builder.id, builder)
    }
  }

  // Step 1 — DOM-based rules
  for (const rule of ALL_RULES) applyRule(rule)

  // Step 2 — URL-path rules: always run them on SPA pages, or when DOM gave nothing
  const domFoundSomething = seen.size > 0
  if (result.isSpa || !domFoundSomething) {
    for (const rule of URL_PATH_RULES) applyRule(rule)
  }

  const CONFIDENCE_RANK: Record<FeatureConfidence, number> = {
    confirmed: 2,
    likely: 1,
    potential: 0,
  }

  return Array.from(seen.values())
    .sort((a, b) => CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence])
    .map(
      (b): DetectedFeature => ({
        id:              b.id,
        name:            b.name,
        category:        b.category,
        confidence:      b.confidence,
        possibleActions: b.possibleActions,
        evidence:        b.evidence,
        sourceUrl:       b.sourceUrl,
        detectedAt:      timestamp,
      }),
    )
}

/**
 * Wraps detectFeatures into a full snapshot ready for the store.
 */
export function buildFeaturesSnapshot(result: AnalysisResult): FeaturesSnapshot {
  return {
    analyzedUrl: result.url,
    pageTitle:   result.pageTitle,
    analyzedAt:  result.analyzedAt,
    features:    detectFeatures(result),
  }
}

// ─── Manual feature entry ─────────────────────────────────────────────────────

export type ManualFeatureCategory = FeatureCategory

export interface ManualFeatureInput {
  name: string
  category: FeatureCategory
  sourceUrl: string
  notes?: string
}

/**
 * Creates a DetectedFeature from manual tester input.
 * Used when the site is a SPA and auto-detection produces no useful results.
 * The feature is given 'likely' confidence and a note explaining it was
 * added manually.
 */
export function createManualFeature(
  input: ManualFeatureInput,
  index: number,
): DetectedFeature {
  const actionMap: Record<FeatureCategory, string[]> = {
    authentication:  ['Enter valid credentials', 'Submit login form', 'Attempt login with invalid credentials', 'Verify error messages'],
    registration:    ['Fill in required fields', 'Submit registration form', 'Attempt with duplicate email', 'Verify confirmation flow'],
    profile:         ['View profile page', 'Edit profile fields', 'Save changes', 'Verify validation'],
    search:          ['Enter a valid query', 'Submit search', 'Enter empty query', 'Verify no-results state'],
    filtering:       ['Apply a filter', 'Apply multiple filters', 'Clear all filters', 'Verify results update'],
    sorting:         ['Sort ascending', 'Sort descending', 'Verify default sort order'],
    navigation:      ['Verify all nav links work', 'Verify active state', 'Test on mobile viewport'],
    forms:           ['Submit with valid data', 'Submit with empty required fields', 'Verify validation messages'],
    'file-upload':   ['Upload valid file', 'Upload oversized file', 'Upload disallowed type'],
    tables:          ['Verify data display', 'Sort by column', 'Verify empty state'],
    pagination:      ['Navigate to next page', 'Navigate to last page', 'Verify boundary controls'],
    product:         ['View product listing', 'Click to view detail', 'Verify name/price/image'],
    'shopping-cart': ['Add item to cart', 'Update quantity', 'Remove item', 'Verify total'],
    checkout:        ['Complete with valid payment', 'Attempt with invalid card', 'Verify order summary'],
    settings:        ['Navigate to settings', 'Update and save a setting', 'Verify persistence'],
    other:           ['Interact with feature', 'Verify expected outcome', 'Verify error handling'],
  }

  return {
    id:              `manual_${input.category}_${index}`,
    name:            input.name,
    category:        input.category,
    confidence:      'likely',
    possibleActions: actionMap[input.category] ?? actionMap['other'],
    evidence: [
      {
        description: input.notes
          ? `Manually added by tester: ${input.notes}`
          : 'Manually added by tester — auto-detection not available for this SPA page',
        source: 'page-title',
      },
    ],
    sourceUrl:  input.sourceUrl,
    detectedAt: new Date().toISOString(),
  }
}

/**
 * scenarioGenerationService.ts
 *
 * Rule-based scenario generator. For each detected feature, a static template
 * library supplies ScenarioTemplate objects. generateScenarios() expands those
 * templates by substituting the feature name, producing fully-formed TestScenario
 * objects with stable IDs like TS-LOGIN-001.
 *
 * No AI is used. Every scenario title, description, and step set is authored here.
 */

import type { DetectedFeature, FeatureCategory } from '../types/analyzer'
import type { TestScenario, ScenarioCategory, ScenariosSnapshot } from '../types/scenarios'
import type { Priority } from '../data/mockData'

// ─── Template primitive ───────────────────────────────────────────────────────

interface ScenarioTemplate {
  suffix: string
  title: (featureName: string) => string
  category: ScenarioCategory
  priority: Priority
  description: (featureName: string) => string
  steps: string[]
}

// ─── ID helpers ───────────────────────────────────────────────────────────────

function featureSlug(name: string): string {
  return name
    .toUpperCase()
    .replace(/PASSWORD/g, 'PWD')
    .replace(/MANAGEMENT/g, 'MGMT')
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .slice(0, 12)
}

// ─── Template library ─────────────────────────────────────────────────────────

const TEMPLATES: Partial<Record<FeatureCategory, ScenarioTemplate[]>> = {

  authentication: [
    {
      suffix: 'POS_VALID',
      title: (f) => `${f} with Valid Credentials`,
      category: 'positive',
      priority: 'critical',
      description: (f) => `Verify a registered user can successfully complete ${f} using valid credentials.`,
      steps: [
        'Navigate to the login / authentication page.',
        'Enter a valid registered email address.',
        'Enter the correct password.',
        'Click the submit / login button.',
        'Verify the user is redirected to the expected page.',
        'Verify the user\'s name or avatar appears in the UI.',
        'Verify no error messages are shown.',
      ],
    },
    {
      suffix: 'NEG_WRONG_PWD',
      title: (f) => `${f} — Incorrect Password`,
      category: 'negative',
      priority: 'critical',
      description: (f) => `Verify ${f} is rejected when an incorrect password is entered.`,
      steps: [
        'Navigate to the authentication page.',
        'Enter a valid registered email address.',
        'Enter an incorrect password.',
        'Submit the form.',
        'Verify login is rejected.',
        'Verify an appropriate error message is displayed.',
        'Verify the user is NOT redirected to a protected page.',
      ],
    },
    {
      suffix: 'NEG_UNREG_EMAIL',
      title: (f) => `${f} — Unregistered Email`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} is rejected for an email address that does not exist.`,
      steps: [
        'Navigate to the authentication page.',
        'Enter an email address not registered in the system.',
        'Enter any password.',
        'Submit the form.',
        'Verify login is rejected.',
        'Verify the error message does not reveal whether the email exists.',
      ],
    },
    {
      suffix: 'NEG_EMPTY',
      title: (f) => `${f} — Empty Fields`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} form prevents submission when required fields are empty.`,
      steps: [
        'Navigate to the authentication page.',
        'Leave the email field empty.',
        'Leave the password field empty.',
        'Click the submit button.',
        'Verify the form is not submitted.',
        'Verify validation messages appear on required fields.',
      ],
    },
    {
      suffix: 'VAL_EMAIL_FORMAT',
      title: (f) => `${f} — Invalid Email Format`,
      category: 'validation',
      priority: 'medium',
      description: (f) => `Verify ${f} form validates the email field format.`,
      steps: [
        'Navigate to the authentication page.',
        'Enter a malformed email (e.g. "notanemail", "user@", "@domain.com").',
        'Attempt to submit.',
        'Verify an inline validation error is shown on the email field.',
        'Verify the form is not submitted.',
      ],
    },
    {
      suffix: 'BOUND_LONG_INPUT',
      title: (f) => `${f} — Extremely Long Input`,
      category: 'boundary',
      priority: 'medium',
      description: (f) => `Verify ${f} form handles inputs that exceed normal expected lengths.`,
      steps: [
        'Enter an email string of 256+ characters.',
        'Enter a password string of 256+ characters.',
        'Attempt to submit.',
        'Verify the application handles the input gracefully (validation error or truncation).',
        'Verify no server errors or unhandled exceptions are surfaced.',
      ],
    },
    {
      suffix: 'EDGE_SPECIAL_CHARS',
      title: (f) => `${f} — Special Characters in Fields`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify ${f} handles special characters without errors.`,
      steps: [
        'Enter special characters in the email field: <, >, ", \', ;, --',
        'Enter special characters in the password field: !@#$%^&*(){}[]',
        'Attempt to submit.',
        'Verify no JavaScript errors or unhandled exceptions occur.',
        'Verify the application returns a normal login error, not a crash.',
      ],
    },
    {
      suffix: 'UI_PWD_MASK',
      title: (f) => `${f} — Password Field Masking`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify the password field in ${f} masks input by default.`,
      steps: [
        'Navigate to the authentication page.',
        'Type a password into the password field.',
        'Verify input is masked (shown as dots or asterisks).',
        'If a show/hide toggle is present, click it and verify the password is revealed.',
        'Click the toggle again and verify masking is restored.',
      ],
    },
    {
      suffix: 'UI_BTN_STATE',
      title: (f) => `${f} — Submit Button Behaviour`,
      category: 'ui',
      priority: 'low',
      description: (f) => `Verify the submit button in ${f} behaves correctly across states.`,
      steps: [
        'Navigate to the authentication page.',
        'Verify the button label is clear and descriptive.',
        'Click submit without filling any fields and verify validation behaviour.',
        'Fill valid fields and verify the button is enabled.',
        'Submit and verify a loading indicator appears while the request processes.',
        'Verify the button is not re-clickable while the request is pending.',
      ],
    },
    {
      suffix: 'UI_ERROR_MSG',
      title: (f) => `${f} — Error Message Visibility`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify error messages in ${f} are clear and visible.`,
      steps: [
        'Trigger a login failure by entering incorrect credentials.',
        'Verify the error message is displayed prominently.',
        'Verify the message is readable (sufficient contrast, descriptive text).',
        'Verify the message does not expose sensitive system details.',
      ],
    },
    {
      suffix: 'SEC_BRUTE_FORCE',
      title: (f) => `${f} — Brute Force Protection Check`,
      category: 'security',
      priority: 'high',
      description: (f) => `Check whether ${f} has protection against repeated failed attempts.`,
      steps: [
        'Attempt login with incorrect credentials 5 times in quick succession.',
        'Check whether an account lockout, CAPTCHA, or rate-limit message appears.',
        'Verify no sensitive error messages expose internal system details.',
        'Document whether brute force protection is present.',
        'Note: This is a check to perform, not an attempt to exploit the system.',
      ],
    },
    {
      suffix: 'SEC_SESSION',
      title: (f) => `${f} — Session Invalidation After Logout`,
      category: 'security',
      priority: 'high',
      description: (_f) => `Check whether the session is properly invalidated after logout.`,
      steps: [
        'Log in with valid credentials.',
        'Note the URL of a protected page.',
        'Log out.',
        'Use the browser back button to attempt to return to the protected page.',
        'Verify the application redirects to the login page.',
        'Verify previously held session cookies are cleared.',
        'Note: This checks for proper session management.',
      ],
    },
    {
      suffix: 'COMPAT_BROWSER',
      title: (f) => `${f} — Cross-Browser Compatibility`,
      category: 'compatibility',
      priority: 'medium',
      description: (f) => `Verify ${f} works correctly across major browsers.`,
      steps: [
        'Complete the login flow in Chrome.',
        'Complete the login flow in Firefox.',
        'Complete the login flow in Edge.',
        'Complete the login flow in Safari (if applicable).',
        'Verify consistent behaviour and appearance across all browsers.',
      ],
    },
  ],

  registration: [
    {
      suffix: 'POS_VALID',
      title: (f) => `${f} with Valid Data`,
      category: 'positive',
      priority: 'critical',
      description: (f) => `Verify a new user can successfully complete ${f} with valid data.`,
      steps: [
        'Navigate to the registration page.',
        'Fill in all required fields with valid data.',
        'Submit the form.',
        'Verify a success message or confirmation email is shown.',
        'Verify the account can be used to log in.',
      ],
    },
    {
      suffix: 'NEG_DUPLICATE_EMAIL',
      title: (f) => `${f} — Duplicate Email`,
      category: 'negative',
      priority: 'critical',
      description: (f) => `Verify ${f} rejects an email already associated with an existing account.`,
      steps: [
        'Navigate to the registration page.',
        'Enter an email that is already registered.',
        'Fill in remaining fields with valid data.',
        'Submit the form.',
        'Verify an error message is shown.',
        'Verify a duplicate account is NOT created.',
      ],
    },
    {
      suffix: 'NEG_PWD_MISMATCH',
      title: (f) => `${f} — Password Mismatch`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} rejects submission when password and confirmation do not match.`,
      steps: [
        'Fill all fields with valid data.',
        'Enter a different value in the confirm password field.',
        'Submit the form.',
        'Verify a validation error appears on the confirm password field.',
        'Verify the form is not submitted.',
      ],
    },
    {
      suffix: 'VAL_PWD_STRENGTH',
      title: (f) => `${f} — Password Strength Requirements`,
      category: 'validation',
      priority: 'high',
      description: (f) => `Verify ${f} enforces password complexity rules.`,
      steps: [
        'Enter a password that is too short (e.g. 3 characters).',
        'Verify a password strength or length error appears.',
        'Enter a password meeting only some requirements and verify feedback.',
        'Enter a fully compliant password and verify it is accepted.',
      ],
    },
    {
      suffix: 'VAL_REQUIRED',
      title: (f) => `${f} — Required Field Validation`,
      category: 'validation',
      priority: 'high',
      description: (f) => `Verify all required fields on the ${f} form are validated.`,
      steps: [
        'Leave all fields empty and attempt to submit.',
        'Verify all required fields show validation messages.',
        'Fill fields one by one and verify validation clears.',
      ],
    },
    {
      suffix: 'SEC_EMAIL_ENUM',
      title: (f) => `${f} — Email Enumeration Check`,
      category: 'security',
      priority: 'medium',
      description: (f) => `Check whether ${f} error messages reveal if an email is already registered.`,
      steps: [
        'Attempt to register with a known-existing email.',
        'Note the exact error message returned.',
        'Verify the message does not explicitly confirm the email exists.',
        'Note: This checks for information disclosure.',
      ],
    },
    {
      suffix: 'USABILITY_FLOW',
      title: (f) => `${f} — Usability Review`,
      category: 'usability',
      priority: 'low',
      description: (f) => `Evaluate the usability of the ${f} flow from a new user perspective.`,
      steps: [
        'Navigate to the registration page as a first-time user.',
        'Assess whether required fields are clearly labelled.',
        'Assess whether password requirements are communicated upfront.',
        'Assess whether the submit button is clearly visible.',
        'Note any friction points or confusing interactions.',
      ],
    },
  ],

  profile: [
    {
      suffix: 'FUNC_VIEW',
      title: (f) => `View ${f}`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify a logged-in user can view their ${f} with correct information.`,
      steps: [
        'Log in with valid credentials.',
        'Navigate to the profile page.',
        'Verify user\'s name, email, and profile data are displayed correctly.',
        'Verify no placeholder or default data appears incorrectly.',
      ],
    },
    {
      suffix: 'FUNC_EDIT',
      title: (f) => `Edit and Save ${f}`,
      category: 'positive',
      priority: 'high',
      description: (f) => `Verify a user can edit ${f} details and changes are persisted.`,
      steps: [
        'Navigate to the profile edit page.',
        'Modify at least one field (e.g. display name).',
        'Save the changes.',
        'Verify a success confirmation is shown.',
        'Reload the page and verify the changes persist.',
      ],
    },
    {
      suffix: 'NEG_INVALID_EMAIL',
      title: (f) => `${f} — Update with Invalid Email`,
      category: 'negative',
      priority: 'medium',
      description: (f) => `Verify the ${f} edit form rejects an invalid email format.`,
      steps: [
        'Navigate to the profile edit page.',
        'Clear the email field and enter a malformed email.',
        'Attempt to save.',
        'Verify a validation error is shown.',
        'Verify the invalid value is not saved.',
      ],
    },
    {
      suffix: 'EDGE_EMPTY_REQUIRED',
      title: (f) => `${f} — Save with Empty Required Fields`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify ${f} form does not allow saving with required fields cleared.`,
      steps: [
        'Navigate to the profile edit page.',
        'Clear a required field.',
        'Attempt to save.',
        'Verify validation prevents saving.',
      ],
    },
  ],

  search: [
    {
      suffix: 'POS_VALID_QUERY',
      title: (f) => `${f} — Valid Query Returns Results`,
      category: 'positive',
      priority: 'high',
      description: (_f) => `Verify entering a known-valid search term returns relevant results.`,
      steps: [
        'Navigate to the search input.',
        'Enter a term known to exist in the system.',
        'Submit the search.',
        'Verify results are displayed and relevant to the search term.',
        'Verify the result count is shown.',
      ],
    },
    {
      suffix: 'NEG_NO_RESULTS',
      title: (f) => `${f} — Query with No Results`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} displays an appropriate empty state when no results are found.`,
      steps: [
        'Enter a search term unlikely to return results.',
        'Submit the search.',
        'Verify a "no results" message is displayed.',
        'Verify no errors or blank pages appear.',
      ],
    },
    {
      suffix: 'NEG_EMPTY_QUERY',
      title: (f) => `${f} — Empty Query`,
      category: 'negative',
      priority: 'medium',
      description: (f) => `Verify ${f} handles empty query submission gracefully.`,
      steps: [
        'Click the search input without typing.',
        'Submit the empty search.',
        'Verify either the form is not submitted or a helpful message is shown.',
        'Verify no errors occur.',
      ],
    },
    {
      suffix: 'EDGE_SPECIAL_CHARS',
      title: (f) => `${f} — Special Characters in Query`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify ${f} handles special characters without errors.`,
      steps: [
        'Enter special characters: <script>, \'OR 1=1--, &, %, @',
        'Submit the search.',
        'Verify the application does not crash.',
        'Verify results or an empty state appear.',
        'Note: This checks for input handling robustness.',
      ],
    },
    {
      suffix: 'BOUND_LONG_QUERY',
      title: (f) => `${f} — Very Long Query`,
      category: 'boundary',
      priority: 'low',
      description: (f) => `Verify ${f} handles an extremely long query.`,
      steps: [
        'Enter a search query of 500+ characters.',
        'Submit the search.',
        'Verify the application does not crash.',
        'Verify it truncates, validates, or returns results gracefully.',
      ],
    },
    {
      suffix: 'UI_RESULTS',
      title: (f) => `${f} — Results Page Layout`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify the ${f} results page is correctly laid out and readable.`,
      steps: [
        'Perform a search with multiple results.',
        'Verify each result shows a title and relevant metadata.',
        'Verify results are visually distinct and easy to scan.',
        'Verify pagination or "load more" works if results exceed one page.',
      ],
    },
  ],

  filtering: [
    {
      suffix: 'POS_SINGLE',
      title: (f) => `Apply Single ${f}`,
      category: 'positive',
      priority: 'high',
      description: (_f) => `Verify applying a single filter reduces results to the expected subset.`,
      steps: [
        'Navigate to the page with filtering controls.',
        'Apply one filter.',
        'Verify the results update to reflect the filter.',
        'Verify only items matching the filter are shown.',
      ],
    },
    {
      suffix: 'POS_MULTI',
      title: (f) => `Apply Multiple ${f}s`,
      category: 'positive',
      priority: 'high',
      description: (_f) => `Verify multiple filters can be applied simultaneously.`,
      steps: [
        'Apply two or more filters with different criteria.',
        'Verify results satisfy ALL applied filters.',
        'Verify the active filters are clearly indicated in the UI.',
      ],
    },
    {
      suffix: 'FUNC_CLEAR',
      title: (f) => `Clear All ${f}s`,
      category: 'functional',
      priority: 'medium',
      description: (_f) => `Verify clearing all filters restores the full result set.`,
      steps: [
        'Apply one or more filters.',
        'Click "Clear all" or remove each filter.',
        'Verify the full result set is restored.',
        'Verify no active filter indicators remain.',
      ],
    },
    {
      suffix: 'EDGE_NO_RESULTS',
      title: (f) => `${f} — Combination with No Results`,
      category: 'edge-case',
      priority: 'medium',
      description: (_f) => `Verify the UI handles a filter combination that returns zero results.`,
      steps: [
        'Apply filters that are mutually exclusive or overly restrictive.',
        'Verify an appropriate "no results" state is displayed.',
        'Verify the filters remain active so the user can adjust them.',
      ],
    },
  ],

  sorting: [
    {
      suffix: 'FUNC_ASCENDING',
      title: (f) => `${f} — Ascending Order`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify ${f} correctly orders items in ascending order.`,
      steps: [
        'Navigate to the sortable list.',
        'Select an ascending sort option.',
        'Verify items are displayed in ascending order.',
        'Verify the sort indicator reflects the ascending direction.',
      ],
    },
    {
      suffix: 'FUNC_DESCENDING',
      title: (f) => `${f} — Descending Order`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify ${f} correctly orders items in descending order.`,
      steps: [
        'Select a descending sort option.',
        'Verify items are displayed in descending order.',
        'Verify the sort indicator reflects the descending direction.',
      ],
    },
    {
      suffix: 'FUNC_DEFAULT',
      title: (f) => `${f} — Default Sort Order`,
      category: 'functional',
      priority: 'medium',
      description: (f) => `Verify the default ${f} order is correct on page load.`,
      steps: [
        'Load the page without applying any sort.',
        'Verify the default ordering matches the expected behaviour.',
        'Verify the sort indicator reflects the default option.',
      ],
    },
  ],

  navigation: [
    {
      suffix: 'FUNC_ALL_LINKS',
      title: (f) => `${f} — All Links Are Functional`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify every link in the ${f} menu navigates to the correct destination.`,
      steps: [
        'Identify all links in the navigation menu.',
        'Click each link one by one.',
        'Verify each link navigates to the correct page.',
        'Verify no broken links (404 pages) exist.',
        'Verify the browser URL updates correctly.',
      ],
    },
    {
      suffix: 'UI_ACTIVE',
      title: (f) => `${f} — Active Page Highlighted`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify the current page is visually indicated in the ${f} menu.`,
      steps: [
        'Navigate to each page accessible via the navigation menu.',
        'Verify the corresponding navigation item is visually highlighted.',
        'Verify no other items appear highlighted simultaneously.',
      ],
    },
    {
      suffix: 'COMPAT_MOBILE',
      title: (f) => `${f} — Mobile Responsiveness`,
      category: 'compatibility',
      priority: 'high',
      description: (f) => `Verify the ${f} menu is accessible and functional on mobile viewports.`,
      steps: [
        'Resize the browser to 375px width.',
        'Verify the navigation collapses to a hamburger menu or equivalent.',
        'Open the mobile menu.',
        'Verify all items are visible and tappable.',
        'Navigate to a page and verify the menu closes.',
      ],
    },
    {
      suffix: 'USABILITY_KB',
      title: (f) => `${f} — Keyboard Accessibility`,
      category: 'usability',
      priority: 'medium',
      description: (f) => `Verify the ${f} menu is fully navigable using the keyboard.`,
      steps: [
        'Focus the navigation menu using the Tab key.',
        'Navigate through each item using Tab / Shift+Tab.',
        'Activate a link using the Enter key.',
        'Verify focus indicators are visible on each item.',
        'Verify no keyboard traps exist.',
      ],
    },
  ],

  forms: [
    {
      suffix: 'POS_VALID_SUBMIT',
      title: (f) => `${f} — Successful Submission`,
      category: 'positive',
      priority: 'high',
      description: (f) => `Verify ${f} can be submitted with valid data and produces a success response.`,
      steps: [
        'Navigate to the form.',
        'Fill in all fields with valid data.',
        'Submit the form.',
        'Verify a success message or state change occurs.',
        'Verify the submitted data is reflected in the system.',
      ],
    },
    {
      suffix: 'NEG_EMPTY_REQUIRED',
      title: (f) => `${f} — Required Fields Empty`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} prevents submission when required fields are empty.`,
      steps: [
        'Leave all required fields blank.',
        'Attempt to submit.',
        'Verify the form is not submitted.',
        'Verify validation messages appear on required fields.',
      ],
    },
    {
      suffix: 'VAL_FIELD_TYPES',
      title: (f) => `${f} — Field Type Validation`,
      category: 'validation',
      priority: 'medium',
      description: (f) => `Verify ${f} validates data types and formats.`,
      steps: [
        'Enter text in a numeric field (if present).',
        'Enter a malformed email in an email field (if present).',
        'Enter a date in an incorrect format (if present).',
        'Verify appropriate validation errors are shown for each.',
      ],
    },
    {
      suffix: 'UI_ERROR_MESSAGES',
      title: (f) => `${f} — Error Message Visibility`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify error messages on ${f} are clear, visible, and correctly placed.`,
      steps: [
        'Trigger validation errors by submitting an incomplete form.',
        'Verify error messages appear adjacent to the relevant fields.',
        'Verify messages are readable and descriptive.',
      ],
    },
    {
      suffix: 'USABILITY_MODAL',
      title: (f) => `${f} — Modal Dialog Accessibility`,
      category: 'usability',
      priority: 'medium',
      description: (f) => `Verify any modal dialogs in ${f} are accessible and dismissible.`,
      steps: [
        'Trigger any modal dialogs in the feature.',
        'Verify focus moves to the modal when it opens.',
        'Close via the close button and verify focus returns to the trigger.',
        'Close via the Escape key.',
        'Close by clicking outside (if supported).',
      ],
    },
  ],

  'file-upload': [
    {
      suffix: 'POS_VALID_FILE',
      title: (f) => `${f} — Upload Valid File`,
      category: 'positive',
      priority: 'high',
      description: (_f) => `Verify a file within allowed type and size limits can be uploaded successfully.`,
      steps: [
        'Navigate to the file upload control.',
        'Select a valid file within the size limit.',
        'Upload the file.',
        'Verify a success message or preview is shown.',
        'Verify the uploaded file is accessible.',
      ],
    },
    {
      suffix: 'NEG_OVERSIZED',
      title: (f) => `${f} — Oversized File Rejected`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} rejects files that exceed the maximum allowed size.`,
      steps: [
        'Attempt to upload a file larger than the maximum size.',
        'Verify the upload is rejected with a clear error stating the size limit.',
        'Verify the file is not stored.',
      ],
    },
    {
      suffix: 'NEG_WRONG_TYPE',
      title: (f) => `${f} — Disallowed File Type`,
      category: 'negative',
      priority: 'high',
      description: (f) => `Verify ${f} rejects file types not on the allowed list.`,
      steps: [
        'Attempt to upload a disallowed file type.',
        'Verify the upload is rejected with a message indicating allowed types.',
        'Verify the file is not stored.',
      ],
    },
    {
      suffix: 'SEC_CONTENT_CHECK',
      title: (f) => `${f} — Server-Side File Validation Check`,
      category: 'security',
      priority: 'critical',
      description: (f) => `Check whether ${f} validates file content server-side, not just by extension.`,
      steps: [
        'Attempt to upload a file with a valid extension but unexpected content.',
        'Verify the upload is rejected by content validation.',
        'Verify the file is not stored or served.',
        'Note: This verifies server-side validation exists, not an attempt to compromise the system.',
      ],
    },
  ],

  tables: [
    {
      suffix: 'FUNC_DATA_DISPLAY',
      title: (f) => `${f} — Correct Data Display`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify ${f} renders the correct data with accurate column headers.`,
      steps: [
        'Navigate to the page with the data table.',
        'Verify column headers are present and descriptive.',
        'Verify rows contain expected values.',
        'Cross-reference at least one row with the data source.',
      ],
    },
    {
      suffix: 'FUNC_SORT',
      title: (f) => `${f} — Column Sorting`,
      category: 'functional',
      priority: 'medium',
      description: (f) => `Verify sortable columns in ${f} sort correctly.`,
      steps: [
        'Click a sortable column header.',
        'Verify data sorts in ascending order.',
        'Click the same header again.',
        'Verify data sorts in descending order.',
        'Verify the sort indicator updates.',
      ],
    },
    {
      suffix: 'EDGE_EMPTY_STATE',
      title: (f) => `${f} — Empty State`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify ${f} shows a meaningful empty state when there is no data.`,
      steps: [
        'Access the table in a state where no records exist.',
        'Verify an appropriate empty state message is shown.',
        'Verify no empty rows or broken layout appears.',
      ],
    },
  ],

  pagination: [
    {
      suffix: 'FUNC_NEXT',
      title: (f) => `${f} — Navigate to Next Page`,
      category: 'functional',
      priority: 'high',
      description: (_f) => `Verify the next page control loads the correct subsequent results.`,
      steps: [
        'Navigate to a page with paginated content.',
        'Note the items on the first page.',
        'Click "Next" or page 2.',
        'Verify different items are shown.',
        'Verify the page indicator updates.',
      ],
    },
    {
      suffix: 'FUNC_LAST',
      title: (f) => `${f} — Navigate to Last Page`,
      category: 'functional',
      priority: 'medium',
      description: (_f) => `Verify the last page shows remaining items and disables the Next button.`,
      steps: [
        'Navigate to the last page via pagination.',
        'Verify the last set of items is shown.',
        'Verify the "Next" button is disabled or hidden.',
      ],
    },
    {
      suffix: 'BOUND_BOUNDARIES',
      title: (f) => `${f} — First and Last Page Boundaries`,
      category: 'boundary',
      priority: 'medium',
      description: (_f) => `Verify pagination controls are correctly disabled at boundaries.`,
      steps: [
        'On the first page, verify the "Previous" button is disabled or hidden.',
        'On the last page, verify the "Next" button is disabled or hidden.',
        'Verify no navigation beyond boundaries is possible.',
      ],
    },
  ],

  product: [
    {
      suffix: 'FUNC_LISTING',
      title: (f) => `${f} — List Displays Correctly`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify the ${f} page shows items with name, price, and image.`,
      steps: [
        'Navigate to the product listing page.',
        'Verify each item shows at minimum a name, price, and image.',
        'Verify no missing images or broken layout.',
      ],
    },
    {
      suffix: 'FUNC_DETAIL',
      title: (f) => `${f} — Detail Page`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify clicking a ${f} navigates to a detail page with full information.`,
      steps: [
        'Click a product on the listing page.',
        'Verify navigation to a detail page.',
        'Verify the detail page shows product name, description, price, and images.',
      ],
    },
    {
      suffix: 'UI_IMAGES',
      title: (f) => `${f} — Image Loading`,
      category: 'ui',
      priority: 'medium',
      description: (f) => `Verify ${f} images load correctly and have appropriate alt text.`,
      steps: [
        'Navigate to the product listing.',
        'Verify all product images load without broken image icons.',
        'Verify images have descriptive alt text for accessibility.',
      ],
    },
  ],

  'shopping-cart': [
    {
      suffix: 'FUNC_ADD',
      title: (f) => `${f} — Add Item`,
      category: 'positive',
      priority: 'critical',
      description: (f) => `Verify an item can be added to the ${f} successfully.`,
      steps: [
        'Navigate to a product page.',
        'Click "Add to cart".',
        'Navigate to the cart.',
        'Verify the item appears in the cart.',
        'Verify the quantity and price are correct.',
      ],
    },
    {
      suffix: 'FUNC_UPDATE_QTY',
      title: (f) => `${f} — Update Item Quantity`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify item quantity in the ${f} can be updated and the total recalculates.`,
      steps: [
        'Add an item to the cart.',
        'Navigate to the cart.',
        'Change the item quantity.',
        'Verify the line total updates.',
        'Verify the cart total updates.',
      ],
    },
    {
      suffix: 'FUNC_REMOVE',
      title: (f) => `${f} — Remove Item`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify an item can be removed from the ${f}.`,
      steps: [
        'Add an item to the cart.',
        'Navigate to the cart.',
        'Click remove on the item.',
        'Verify the item is removed.',
        'Verify the total updates accordingly.',
      ],
    },
    {
      suffix: 'EDGE_EMPTY_CART',
      title: (f) => `${f} — Empty Cart State`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify the ${f} shows an appropriate empty state.`,
      steps: [
        'Remove all items from the cart.',
        'Verify an appropriate empty cart message is shown.',
        'Verify no totals or checkout button appear for an empty cart.',
      ],
    },
  ],

  checkout: [
    {
      suffix: 'POS_VALID_PAYMENT',
      title: (f) => `${f} — Valid Payment Completes Order`,
      category: 'positive',
      priority: 'critical',
      description: (f) => `Verify ${f} can be completed successfully with valid payment information.`,
      steps: [
        'Add items to cart and proceed to checkout.',
        'Fill in valid shipping and payment details.',
        'Confirm the order.',
        'Verify an order confirmation page is shown.',
        'Verify an order confirmation email is received.',
      ],
    },
    {
      suffix: 'NEG_INVALID_CARD',
      title: (f) => `${f} — Invalid Card Details`,
      category: 'negative',
      priority: 'critical',
      description: (f) => `Verify ${f} rejects invalid payment card details.`,
      steps: [
        'Proceed to checkout.',
        'Enter an invalid card number.',
        'Attempt to complete the order.',
        'Verify the payment is rejected with a clear error.',
        'Verify no order is created.',
      ],
    },
    {
      suffix: 'FUNC_ORDER_SUMMARY',
      title: (f) => `${f} — Order Summary Accuracy`,
      category: 'functional',
      priority: 'high',
      description: (f) => `Verify the ${f} order summary displays accurate items, quantities, and totals.`,
      steps: [
        'Add specific items to the cart.',
        'Proceed to checkout.',
        'Verify the order summary matches the cart contents.',
        'Verify the total is correctly calculated including any taxes or shipping.',
      ],
    },
    {
      suffix: 'FUNC_PROMO_CODE',
      title: (f) => `${f} — Promo Code Application`,
      category: 'functional',
      priority: 'medium',
      description: (f) => `Verify a valid promo code correctly reduces the ${f} total.`,
      steps: [
        'Proceed to checkout.',
        'Enter a valid promo code.',
        'Verify the discount is applied and the total updates.',
        'Enter an invalid promo code and verify an error message.',
      ],
    },
    {
      suffix: 'SEC_PAYMENT_DATA',
      title: (f) => `${f} — Payment Data Security Check`,
      category: 'security',
      priority: 'critical',
      description: (f) => `Check whether payment data in ${f} is handled securely.`,
      steps: [
        'Verify the checkout page uses HTTPS (padlock in browser).',
        'Verify card numbers are not visible in plain text in the DOM or network requests.',
        'Verify card numbers are masked in the UI after entry.',
        'Note: This is a security check to perform, not an exploitation attempt.',
      ],
    },
  ],

  settings: [
    {
      suffix: 'FUNC_NAVIGATE',
      title: (f) => `Navigate to ${f}`,
      category: 'functional',
      priority: 'medium',
      description: (f) => `Verify the ${f} page is accessible and renders correctly.`,
      steps: [
        'Navigate to the settings page.',
        'Verify all settings sections are visible.',
        'Verify no errors or broken layout.',
      ],
    },
    {
      suffix: 'FUNC_SAVE',
      title: (f) => `${f} — Update and Save`,
      category: 'functional',
      priority: 'high',
      description: (_f) => `Verify a setting can be changed and saved.`,
      steps: [
        'Navigate to settings.',
        'Change a setting.',
        'Save the changes.',
        'Verify a success confirmation is shown.',
        'Reload the page and verify the change persists.',
      ],
    },
    {
      suffix: 'EDGE_PERSISTENCE',
      title: (f) => `${f} — Changes Persist After Session`,
      category: 'edge-case',
      priority: 'medium',
      description: (f) => `Verify ${f} changes persist after logging out and back in.`,
      steps: [
        'Change and save a setting.',
        'Log out.',
        'Log back in.',
        'Navigate to settings.',
        'Verify the saved change is still applied.',
      ],
    },
  ],

  other: [
    {
      suffix: 'FUNC_BASIC',
      title: (f) => `${f} — Basic Functional Verification`,
      category: 'functional',
      priority: 'medium',
      description: (f) => `Verify the ${f} feature operates as expected under normal conditions.`,
      steps: [
        'Navigate to the area of the application where this feature is located.',
        'Interact with the feature using typical inputs.',
        'Verify the expected outcome occurs.',
        'Verify no errors are displayed.',
      ],
    },
    {
      suffix: 'NEG_ERROR_HANDLING',
      title: (f) => `${f} — Error Handling`,
      category: 'negative',
      priority: 'medium',
      description: (f) => `Verify the ${f} feature handles unexpected inputs or states gracefully.`,
      steps: [
        'Attempt to use the feature with invalid or edge-case inputs.',
        'Verify the application shows a helpful error message.',
        'Verify the application does not crash or produce unhandled exceptions.',
      ],
    },
    {
      suffix: 'UI_VISUAL',
      title: (f) => `${f} — Visual Review`,
      category: 'ui',
      priority: 'low',
      description: (f) => `Verify the ${f} feature is visually correct and consistent with the rest of the UI.`,
      steps: [
        'Navigate to the feature.',
        'Verify fonts, colours, and spacing are consistent with the application design.',
        'Verify no truncated text, overlapping elements, or broken layouts.',
        'Verify the feature is responsive on different screen sizes.',
      ],
    },
  ],
}

// ─── Generation engine ────────────────────────────────────────────────────────

/**
 * Generates TestScenario objects for a single DetectedFeature using its
 * category to look up the appropriate template set.
 */
export function generateScenariosForFeature(
  feature: DetectedFeature,
): TestScenario[] {
  const templates = TEMPLATES[feature.category] ?? TEMPLATES['other'] ?? []
  const slug = featureSlug(feature.name)
  const now = new Date().toISOString()

  return templates.map((tmpl, index): TestScenario => ({
    id:                  makeId(slug, tmpl.suffix, index),
    title:               tmpl.title(feature.name),
    featureId:           feature.id,
    featureName:         feature.name,
    featureCategory:     feature.category,
    category:            tmpl.category,
    priority:            tmpl.priority,
    description:         tmpl.description(feature.name),
    steps:               tmpl.steps,
    status:              'not-started',
    createdAt:           now,
    convertedToTestCase: false,
  }))
}

/** Makes the scenario ID (needed as a helper by makeId above). */
function makeId(slug: string, _suffix: string, index: number): string {
  const n = String(index + 1).padStart(3, '0')
  return `TS-${slug}-${n}`
}

/**
 * Generates scenarios for all provided features, deduplicates by ID,
 * and returns them as a ScenariosSnapshot.
 */
export function generateScenarios(
  features: DetectedFeature[],
  sourceUrl: string,
): ScenariosSnapshot {
  const seen = new Set<string>()
  const all: TestScenario[] = []

  for (const feature of features) {
    for (const scenario of generateScenariosForFeature(feature)) {
      if (!seen.has(scenario.id)) {
        seen.add(scenario.id)
        all.push(scenario)
      }
    }
  }

  return {
    sourceUrl,
    generatedAt: new Date().toISOString(),
    scenarios: all,
  }
}

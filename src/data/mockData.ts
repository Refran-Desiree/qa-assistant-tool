// ─── Types ────────────────────────────────────────────────────────────────────

export type TestStatus = 'passed' | 'failed' | 'blocked' | 'not-run' | 'in-progress'
export type Priority   = 'critical' | 'high' | 'medium' | 'low'
export type BugSeverity = 'critical' | 'major' | 'minor' | 'trivial'
export type BugStatus   = 'open' | 'in-progress' | 'resolved' | 'closed' | 'wont-fix'

export interface TestCase {
  id: string
  title: string
  module: string
  priority: Priority
  status: TestStatus
  assignee: string
  updatedAt: string
}

export interface BugReport {
  id: string
  title: string
  severity: BugSeverity
  status: BugStatus
  module: string
  reporter: string
  createdAt: string
}

export interface ActivityItem {
  id: string
  type: 'test_run' | 'bug_filed' | 'case_created' | 'case_updated'
  message: string
  actor: string
  timestamp: string
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

export const mockTestCases: TestCase[] = [
  {
    id: 'TC-001',
    title: 'Verify user login with valid credentials',
    module: 'Authentication',
    priority: 'critical',
    status: 'passed',
    assignee: 'Alice M.',
    updatedAt: '2 hours ago',
  },
  {
    id: 'TC-002',
    title: 'Verify login fails with invalid password',
    module: 'Authentication',
    priority: 'high',
    status: 'passed',
    assignee: 'Alice M.',
    updatedAt: '2 hours ago',
  },
  {
    id: 'TC-003',
    title: 'Verify password reset email is sent',
    module: 'Authentication',
    priority: 'high',
    status: 'failed',
    assignee: 'Bob K.',
    updatedAt: '5 hours ago',
  },
  {
    id: 'TC-004',
    title: 'Verify product search returns correct results',
    module: 'Search',
    priority: 'medium',
    status: 'not-run',
    assignee: 'Carol T.',
    updatedAt: '1 day ago',
  },
  {
    id: 'TC-005',
    title: 'Verify checkout total calculation',
    module: 'Checkout',
    priority: 'critical',
    status: 'blocked',
    assignee: 'Bob K.',
    updatedAt: '3 hours ago',
  },
  {
    id: 'TC-006',
    title: 'Verify user profile picture upload',
    module: 'Profile',
    priority: 'low',
    status: 'not-run',
    assignee: 'Carol T.',
    updatedAt: '2 days ago',
  },
]

export const mockBugReports: BugReport[] = [
  {
    id: 'BUG-001',
    title: 'Password reset link expires too quickly',
    severity: 'major',
    status: 'open',
    module: 'Authentication',
    reporter: 'Bob K.',
    createdAt: '5 hours ago',
  },
  {
    id: 'BUG-002',
    title: 'Checkout total does not reflect applied coupon',
    severity: 'critical',
    status: 'in-progress',
    module: 'Checkout',
    reporter: 'Bob K.',
    createdAt: '3 hours ago',
  },
  {
    id: 'BUG-003',
    title: 'Search results page shows duplicate items',
    severity: 'minor',
    status: 'open',
    module: 'Search',
    reporter: 'Carol T.',
    createdAt: '1 day ago',
  },
  {
    id: 'BUG-004',
    title: 'Mobile nav menu does not close on outside click',
    severity: 'minor',
    status: 'resolved',
    module: 'Navigation',
    reporter: 'Alice M.',
    createdAt: '2 days ago',
  },
  {
    id: 'BUG-005',
    title: 'Profile avatar upload silently fails for PNG > 2 MB',
    severity: 'major',
    status: 'open',
    module: 'Profile',
    reporter: 'Carol T.',
    createdAt: '3 days ago',
  },
]

export const mockActivity: ActivityItem[] = [
  {
    id: 'act-1',
    type: 'test_run',
    message: 'Executed authentication test suite — 14/16 passed',
    actor: 'Alice M.',
    timestamp: '2 hours ago',
  },
  {
    id: 'act-2',
    type: 'bug_filed',
    message: 'Filed BUG-002: Checkout total does not reflect coupon',
    actor: 'Bob K.',
    timestamp: '3 hours ago',
  },
  {
    id: 'act-3',
    type: 'bug_filed',
    message: 'Filed BUG-001: Password reset link expires too quickly',
    actor: 'Bob K.',
    timestamp: '5 hours ago',
  },
  {
    id: 'act-4',
    type: 'case_created',
    message: 'Created 6 new test cases for Search module',
    actor: 'Carol T.',
    timestamp: '1 day ago',
  },
  {
    id: 'act-5',
    type: 'test_run',
    message: 'Executed navigation regression suite — 8/8 passed',
    actor: 'Alice M.',
    timestamp: '1 day ago',
  },
  {
    id: 'act-6',
    type: 'case_updated',
    message: 'Updated TC-005: Added pre-conditions for checkout test',
    actor: 'Bob K.',
    timestamp: '2 days ago',
  },
]

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

export const dashboardStats = {
  totalTestCases: 48,
  passed:         22,
  failed:          5,
  blocked:         3,
  notRun:         18,
  inProgress:      0,
  totalBugs:      12,
  openBugs:        7,
  passRate:        Math.round((22 / (22 + 5)) * 100), // 81%
}

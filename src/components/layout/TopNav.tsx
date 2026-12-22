import { useLocation } from 'react-router-dom'
import {
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Search,
  HelpCircle,
} from 'lucide-react'
import clsx from 'clsx'

const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/':           { title: 'Dashboard',        subtitle: 'Overview of your testing activity' },
  '/analyzer':   { title: 'Website Analyzer', subtitle: 'Analyze and discover testable features' },
  '/features':   { title: 'Features',         subtitle: 'Manage features identified for testing' },
  '/scenarios':  { title: 'Test Scenarios',   subtitle: 'Organize and review test scenarios' },
  '/test-cases': { title: 'Test Cases',       subtitle: 'Create, view, and manage test cases' },
  '/execution':  { title: 'Test Execution',   subtitle: 'Run and track test execution cycles' },
  '/bugs':       { title: 'Bug Reports',      subtitle: 'Log and track defects' },
  '/reports':    { title: 'Reports',          subtitle: 'Analytics and testing metrics' },
  '/settings':   { title: 'Settings',         subtitle: 'Configure your workspace' },
}

interface TopNavProps {
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
}

export function TopNav({ sidebarCollapsed, onToggleSidebar }: TopNavProps) {
  const location = useLocation()

  const match = Object.entries(routeTitles).find(([path]) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path),
  )
  const pageInfo = match?.[1] ?? { title: 'QA Assistant', subtitle: '' }

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center px-4 gap-3 shrink-0 z-10">
      {/* Sidebar toggle */}
      <button
        onClick={onToggleSidebar}
        className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-ring"
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {sidebarCollapsed
          ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          : <PanelLeftClose className="h-4 w-4" aria-hidden="true" />}
      </button>

      {/* Page title */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold text-slate-900 truncate">{pageInfo.title}</h2>
          {pageInfo.subtitle && (
            <span className="hidden md:inline text-xs text-slate-400">{pageInfo.subtitle}</span>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1">
        {/* Search */}
        <button
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-400 bg-slate-50 hover:bg-white hover:border-slate-300 transition-colors focus-ring w-52 hidden lg:flex"
          aria-label="Search"
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="text-xs">Search anything…</span>
          <kbd className="ml-auto text-[10px] font-mono bg-slate-200 text-slate-500 px-1.5 py-0.5 rounded hidden xl:inline">
            ⌘K
          </kbd>
        </button>

        {/* Help */}
        <button
          className={clsx(
            'flex items-center justify-center w-8 h-8 rounded-lg text-slate-400',
            'hover:bg-slate-100 hover:text-slate-600 transition-colors focus-ring',
          )}
          aria-label="Help"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Notifications */}
        <button
          className={clsx(
            'relative flex items-center justify-center w-8 h-8 rounded-lg text-slate-400',
            'hover:bg-slate-100 hover:text-slate-600 transition-colors focus-ring',
          )}
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* User avatar */}
        <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center ml-1 cursor-pointer hover:ring-2 hover:ring-brand-300 transition-all">
          <span className="text-xs font-semibold text-white" aria-hidden="true">QA</span>
        </div>
      </div>
    </header>
  )
}

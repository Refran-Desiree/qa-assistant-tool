import { NavLink, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import {
  LayoutDashboard,
  Globe,
  Layers,
  ListChecks,
  ClipboardList,
  PlayCircle,
  Bug,
  BarChart3,
  Settings,
  ChevronRight,
  FlaskConical,
} from 'lucide-react'
import { getTestCasesSnapshot } from '../../store/testCasesStore'
import { getBugReportsSnapshot } from '../../store/bugReportsStore'
import { getScenariosSnapshot } from '../../store/scenariosStore'
import { useState, useEffect } from 'react'

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  badge?: string | number
}

interface SidebarProps {
  collapsed: boolean
}

/** Lightweight hook that re-renders every second to pick up store changes. */
function useLiveCounts() {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 2000)
    return () => clearInterval(id)
  }, [])
  const openBugs = (getBugReportsSnapshot()?.reports ?? []).filter(
    (r) => r.status === 'open' || r.status === 'reopened',
  ).length
  const notRunCases = (getTestCasesSnapshot()?.cases ?? []).filter(
    (c) => c.status === 'not-run',
  ).length
  const scenarios = getScenariosSnapshot()?.scenarios.length ?? 0
  return { openBugs, notRunCases, scenarios }
}

export function Sidebar({ collapsed }: SidebarProps) {
  const location = useLocation()
  const { openBugs, notRunCases, scenarios } = useLiveCounts()

  const navItems: NavItem[] = [
    { label: 'Dashboard',        href: '/',               icon: <LayoutDashboard /> },
    { label: 'Website Analyzer', href: '/analyzer',       icon: <Globe /> },
    { label: 'Features',         href: '/features',       icon: <Layers /> },
    { label: 'Test Scenarios',   href: '/scenarios',      icon: <ListChecks />,   badge: scenarios > 0 ? scenarios : undefined },
    { label: 'Test Cases',       href: '/test-cases',     icon: <ClipboardList />, badge: notRunCases > 0 ? notRunCases : undefined },
    { label: 'Test Execution',   href: '/execution',      icon: <PlayCircle /> },
    { label: 'Bug Reports',      href: '/bugs',           icon: <Bug />,          badge: openBugs > 0 ? openBugs : undefined },
    { label: 'Reports',          href: '/reports',        icon: <BarChart3 /> },
    { label: 'Settings',         href: '/settings',       icon: <Settings /> },
  ]

  return (
    <aside
      className={clsx(
        'flex flex-col h-full bg-slate-900 text-white transition-all duration-300 ease-in-out',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      {/* Logo */}
      <div
        className={clsx(
          'flex items-center gap-3 px-4 py-4 border-b border-slate-700/60 shrink-0',
          collapsed && 'justify-center px-2',
        )}
      >
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-600 shrink-0">
          <FlaskConical className="h-4 w-4 text-white" aria-hidden="true" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <span className="text-sm font-bold text-white leading-tight block">QA Assistant</span>
            <span className="text-xs text-slate-400 leading-tight block">Testing Tool</span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5" aria-label="Main navigation">
        {navItems.map((item) => {
          const isActive =
            item.href === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.href)

          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={clsx(
                'sidebar-item',
                isActive ? 'sidebar-item-active' : 'sidebar-item-inactive',
                collapsed && 'justify-center px-2',
              )}
              title={collapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="[&>svg]:h-[18px] [&>svg]:w-[18px] shrink-0" aria-hidden="true">
                {item.icon}
              </span>

              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto shrink-0 flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 text-white text-[10px] font-semibold">
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                  )}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="px-4 py-3 border-t border-slate-700/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
              <span className="text-xs font-semibold text-white">QA</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">QA Tester</p>
              <p className="text-[10px] text-slate-400 truncate">qa@example.com</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}

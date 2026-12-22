import { useState } from 'react'
import {
  Settings as SettingsIcon,
  User,
  Bell,
  Palette,
  Shield,
  Database,
  Plug,
  ChevronRight,
  FlaskConical,
} from 'lucide-react'
import { PageHeader, Card } from '../components/ui'
import { useTestCasesStore } from '../store/testCasesStore'
import { useBugReportsStore } from '../store/bugReportsStore'
import { useScenariosStore } from '../store/scenariosStore'
import { useFeaturesStore } from '../store/featuresStore'
import { clearTestCases } from '../store/testCasesStore'
import { clearBugReports } from '../store/bugReportsStore'
import { clearScenariosSnapshot } from '../store/scenariosStore'
import { clearSnapshot as clearFeaturesSnapshot } from '../store/featuresStore'

const settingsSections = [
  {
    icon: <User className="h-4 w-4" />,
    title: 'Profile',
    desc: 'Manage your name, email, and account preferences.',
    color: 'text-brand-600',
    bg: 'bg-brand-50',
    comingSoon: true,
  },
  {
    icon: <Bell className="h-4 w-4" />,
    title: 'Notifications',
    desc: 'Configure alerts for test failures, bug assignments, and cycle completions.',
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    comingSoon: true,
  },
  {
    icon: <Palette className="h-4 w-4" />,
    title: 'Appearance',
    desc: 'Theme, density, and display preferences.',
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    comingSoon: true,
  },
  {
    icon: <Shield className="h-4 w-4" />,
    title: 'Security',
    desc: 'Password, two-factor authentication, and session management.',
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    comingSoon: true,
  },
  {
    icon: <Plug className="h-4 w-4" />,
    title: 'Integrations',
    desc: 'Connect to Jira, GitHub, Slack, and other external tools.',
    color: 'text-sky-600',
    bg: 'bg-sky-50',
    comingSoon: true,
  },
]

export function Settings() {
  const { cases }   = useTestCasesStore()
  const { reports } = useBugReportsStore()
  const { snapshot: scenariosSnap } = useScenariosStore()
  const { snapshot: featuresSnap }  = useFeaturesStore()

  const [confirmClear, setConfirmClear] = useState(false)
  const [cleared, setCleared] = useState(false)

  function handleClearAll() {
    clearTestCases()
    clearBugReports()
    clearScenariosSnapshot()
    clearFeaturesSnapshot()
    setConfirmClear(false)
    setCleared(true)
    setTimeout(() => setCleared(false), 3000)
  }

  const totalItems = cases.length + reports.length +
    (scenariosSnap?.scenarios.length ?? 0) +
    (featuresSnap?.features.length ?? 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Configure your workspace, integrations, and preferences"
      />

      {/* Section cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {settingsSections.map((section) => (
          <Card key={section.title} padding="md">
            <div className="flex items-start gap-3">
              <div className={`flex items-center justify-center w-9 h-9 rounded-lg shrink-0 ${section.bg} ${section.color}`}>
                {section.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">{section.title}</h3>
                  {section.comingSoon && (
                    <span className="text-[10px] font-medium text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                      Soon
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{section.desc}</p>
              </div>
            </div>
            <button
              disabled
              title="This feature is coming in a future version"
              className="mt-4 w-full flex items-center justify-between px-3 py-2 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed"
            >
              <span>Configure</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Card>
        ))}
      </div>

      {/* ── Data Management ──────────────────────────────────────────────────── */}
      <Card padding="md">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 text-slate-600 shrink-0">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Data Management</h3>
            <p className="text-xs text-slate-500 mt-0.5">Manage locally stored test data. All data is saved in your browser's localStorage.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Features',     value: featuresSnap?.features.length ?? 0  },
            { label: 'Scenarios',    value: scenariosSnap?.scenarios.length ?? 0 },
            { label: 'Test Cases',   value: cases.length                         },
            { label: 'Bug Reports',  value: reports.length                       },
          ].map((s) => (
            <div key={s.label} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-[10px] text-slate-500 uppercase tracking-wide">{s.label}</p>
              <p className="text-lg font-bold text-slate-800 mt-0.5">{s.value}</p>
            </div>
          ))}
        </div>

        {cleared && (
          <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 mb-3">
            All application data has been cleared.
          </div>
        )}

        {!confirmClear ? (
          <button
            type="button"
            disabled={totalItems === 0}
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Clear All Application Data
          </button>
        ) : (
          <div className="flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-xs text-red-700 flex-1">
              This will permanently delete all {totalItems} saved item{totalItems !== 1 ? 's' : ''} (features, scenarios, test cases, and bug reports). This cannot be undone.
            </p>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* ── About ────────────────────────────────────────────────────────────── */}
      <Card padding="md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-brand-50 text-brand-600">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">QA Testing Assistant</h3>
              <p className="text-xs text-slate-500 mt-0.5">Version 1.0.0 — Complete QA Testing Tool</p>
            </div>
          </div>
          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            Up to date
          </span>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-500 leading-relaxed">
            <span className="font-medium text-slate-700">How data is stored:</span> All test data (features, scenarios, test cases, bug reports) is saved in your browser's localStorage. Data is not sent to any server and persists across page refreshes. Clearing your browser data or using private browsing mode will erase all saved data.
          </p>
          <div className="flex flex-wrap gap-3 mt-3">
            {[
              { icon: <SettingsIcon className="h-3.5 w-3.5" />, text: 'Client-side only' },
              { icon: <Shield className="h-3.5 w-3.5" />,       text: 'No server required' },
              { icon: <Database className="h-3.5 w-3.5" />,     text: 'localStorage persistence' },
            ].map(({ icon, text }) => (
              <span key={text} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full">
                {icon} {text}
              </span>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}

import {
  Globe,
  FileText,
  MousePointerClick,
  ClipboardList,
  AlertTriangle,
  Clock,
  Hash,
  Link2,
  Type,
  KeyRound,
  Mail,
  ChevronDown,
  ListTree,
  CheckSquare,
  CircleDot,
  AlignJustify,
  Table2,
  Navigation,
  Layers,
  Image,
  Frame,
  ExternalLink,
} from 'lucide-react'
import { Badge } from '../../components/ui'
import type { AnalysisResult, DetectedForm, DetectedPage, PageCategory } from '../../types/analyzer'
import { CollapsibleSection } from './CollapsibleSection'
import { CategoryIcon, CATEGORY_LABEL } from './CategoryIcon'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function StatPill({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col items-center px-4 py-3 bg-slate-50 rounded-lg border border-slate-200 min-w-[80px]">
      <span className="text-lg font-bold text-slate-900">{value}</span>
      <span className="text-[10px] text-slate-500 mt-0.5 text-center leading-tight">{label}</span>
    </div>
  )
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-b-0">
      <span className="shrink-0 [&>svg]:h-3.5 [&>svg]:w-3.5 text-slate-400 mt-0.5" aria-hidden="true">
        {icon}
      </span>
      <span className="text-xs text-slate-500 w-32 shrink-0">{label}</span>
      <span className="text-xs text-slate-800 font-medium break-all">{value}</span>
    </div>
  )
}

const ELEMENT_ROWS: Array<{
  key: keyof AnalysisResult['interactiveElements']
  icon: React.ReactNode
  label: string
}> = [
  { key: 'links',           icon: <Link2 />,            label: 'Links'           },
  { key: 'buttons',         icon: <MousePointerClick />, label: 'Buttons'         },
  { key: 'textInputs',      icon: <Type />,              label: 'Text Inputs'     },
  { key: 'emailFields',     icon: <Mail />,              label: 'Email Fields'    },
  { key: 'passwordFields',  icon: <KeyRound />,          label: 'Password Fields' },
  { key: 'dropdowns',       icon: <ChevronDown />,       label: 'Dropdowns'       },
  { key: 'checkboxes',      icon: <CheckSquare />,       label: 'Checkboxes'      },
  { key: 'radioButtons',    icon: <CircleDot />,         label: 'Radio Buttons'   },
  { key: 'navigationMenus', icon: <Navigation />,        label: 'Nav Menus'       },
  { key: 'tables',          icon: <Table2 />,            label: 'Tables'          },
  { key: 'modals',          icon: <Layers />,            label: 'Modals / Dialogs'},
  { key: 'images',          icon: <Image />,             label: 'Images'          },
  { key: 'iframes',         icon: <Frame />,             label: 'iFrames'         },
]

// ─── Sections ─────────────────────────────────────────────────────────────────

function WebsiteInfoSection({ result }: { result: AnalysisResult }) {
  const duration =
    result.fetchDurationMs < 1000
      ? `${result.fetchDurationMs} ms`
      : `${(result.fetchDurationMs / 1000).toFixed(1)} s`

  return (
    <CollapsibleSection
      title="Website Information"
      icon={<Globe />}
      defaultOpen
      badge={
        result.possiblyBlocked
          ? <Badge variant="warning" size="sm">May be blocked</Badge>
          : <Badge variant="success" size="sm" dot>Fetched</Badge>
      }
    >
      <div className="px-5 py-4 space-y-0">
        <InfoRow icon={<Globe />}     label="URL"          value={<a href={result.url} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline flex items-center gap-1">{result.url}<ExternalLink className="h-3 w-3 shrink-0" /></a>} />
        <InfoRow icon={<FileText />}  label="Page Title"   value={result.pageTitle} />
        {result.metaDescription && (
          <InfoRow icon={<AlignJustify />} label="Description" value={result.metaDescription} />
        )}
        <InfoRow icon={<Hash />}      label="HTTP Status"  value={result.httpStatus ?? '—'} />
        <InfoRow icon={<Clock />}     label="Fetch Time"   value={duration} />
        <InfoRow icon={<Link2 />}     label="Links Found"  value={result.interactiveElements.links} />
        <InfoRow icon={<ClipboardList />} label="Forms Found" value={result.forms.length} />
        <InfoRow icon={<MousePointerClick />} label="Buttons Found" value={result.interactiveElements.buttons} />
      </div>
    </CollapsibleSection>
  )
}

// ──────────────────────────────────────────────────────────────────────────────

function groupPagesByCategory(pages: DetectedPage[]): Map<PageCategory, DetectedPage[]> {
  const map = new Map<PageCategory, DetectedPage[]>()
  for (const page of pages) {
    if (!map.has(page.category)) map.set(page.category, [])
    map.get(page.category)!.push(page)
  }
  return map
}

function PagesSection({ result }: { result: AnalysisResult }) {
  const grouped = groupPagesByCategory(result.pages)

  return (
    <CollapsibleSection
      title="Pages Detected"
      subtitle={`(same-origin links only)`}
      icon={<ListTree />}
      defaultOpen
      badge={
        <Badge variant="neutral" size="sm">{result.pages.length} found</Badge>
      }
    >
      {result.pages.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-400 text-center">
          No same-origin page links were found in the fetched HTML.
        </p>
      ) : (
        <div className="px-5 py-4 space-y-4">
          {Array.from(grouped.entries()).map(([category, pages]) => (
            <div key={category}>
              <div className="flex items-center gap-2 mb-2">
                <CategoryIcon category={category} />
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  {CATEGORY_LABEL[category]}
                </span>
                <span className="text-xs text-slate-400">({pages.length})</span>
              </div>
              <ul className="space-y-1 ml-8">
                {pages.map((page) => (
                  <li key={page.url} className="flex items-center gap-2 text-xs">
                    <a
                      href={page.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-600 hover:underline truncate max-w-xs"
                      title={page.url}
                    >
                      {page.label}
                    </a>
                    <span className="text-slate-300 truncate hidden sm:inline">{page.url}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </CollapsibleSection>
  )
}

// ──────────────────────────────────────────────────────────────────────────────

function FormCard({ form, index }: { form: DetectedForm; index: number }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
        aria-expanded={open}
      >
        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-brand-50 text-brand-600 text-xs font-bold shrink-0">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium text-slate-800 truncate">{form.label}</span>
          <span className="text-xs text-slate-400 ml-2">
            {form.fieldCount} field{form.fieldCount !== 1 ? 's' : ''}
            {form.method && ` · ${form.method.toUpperCase()}`}
          </span>
        </div>
        {form.hasSubmit && <Badge variant="success" size="sm">Submit</Badge>}
        {open
          ? <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          : <ChevronDown className="h-4 w-4 text-slate-400 shrink-0 -rotate-90" />}
      </button>

      {open && form.fields.length > 0 && (
        <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400">
                <th className="pb-2 font-medium pr-4">Type</th>
                <th className="pb-2 font-medium pr-4">Name / ID</th>
                <th className="pb-2 font-medium pr-4">Label</th>
                <th className="pb-2 font-medium">Required</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {form.fields.map((f, fi) => (
                <tr key={fi} className="text-slate-700">
                  <td className="py-1.5 pr-4 font-mono text-[11px]">{f.type}</td>
                  <td className="py-1.5 pr-4 truncate max-w-[120px] text-slate-500">
                    {f.name || f.id || <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-1.5 pr-4 truncate max-w-[160px]">
                    {f.label || f.placeholder || <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-1.5">
                    {f.required
                      ? <Badge variant="danger" size="sm">Yes</Badge>
                      : <span className="text-slate-300">No</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && form.fields.length === 0 && (
        <p className="px-4 py-3 text-xs text-slate-400 bg-slate-50/50 border-t border-slate-100">
          No user-facing input fields detected in this form.
        </p>
      )}
    </div>
  )
}

import { useState } from 'react'

function FormsSection({ result }: { result: AnalysisResult }) {
  return (
    <CollapsibleSection
      title="Forms Detected"
      icon={<ClipboardList />}
      defaultOpen
      badge={<Badge variant="neutral" size="sm">{result.forms.length} found</Badge>}
    >
      {result.forms.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-400 text-center">
          No &lt;form&gt; elements were found in the fetched HTML.
        </p>
      ) : (
        <div className="px-5 py-4 space-y-2">
          {result.forms.map((form, i) => (
            <FormCard key={i} form={form} index={i} />
          ))}
        </div>
      )}
    </CollapsibleSection>
  )
}

// ──────────────────────────────────────────────────────────────────────────────

function InteractiveElementsSection({ result }: { result: AnalysisResult }) {
  const total = Object.values(result.interactiveElements).reduce((s, v) => s + v, 0)
  const detected = ELEMENT_ROWS.filter(
    (r) => result.interactiveElements[r.key] > 0,
  )

  return (
    <CollapsibleSection
      title="Interactive Elements"
      icon={<MousePointerClick />}
      defaultOpen
      badge={<Badge variant="neutral" size="sm">{total} total</Badge>}
    >
      <div className="px-5 py-4">
        {/* Summary pills — only non-zero */}
        <div className="flex flex-wrap gap-2 mb-4">
          {detected.length === 0
            ? <p className="text-sm text-slate-400">No interactive elements detected.</p>
            : detected.map((row) => (
                <StatPill
                  key={row.key}
                  label={row.label}
                  value={result.interactiveElements[row.key]}
                />
              ))
          }
        </div>

        {/* Full table including zeros */}
        <details className="group">
          <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-600 select-none list-none flex items-center gap-1">
            <ChevronDown className="h-3 w-3 group-open:rotate-180 transition-transform" aria-hidden="true" />
            Show all element types
          </summary>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ELEMENT_ROWS.map((row) => (
              <div
                key={row.key}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
              >
                <span className="[&>svg]:h-3.5 [&>svg]:w-3.5 text-slate-400 shrink-0" aria-hidden="true">
                  {row.icon}
                </span>
                <span className="text-xs text-slate-600 flex-1">{row.label}</span>
                <span className={`text-xs font-bold ${result.interactiveElements[row.key] > 0 ? 'text-slate-800' : 'text-slate-300'}`}>
                  {result.interactiveElements[row.key]}
                </span>
              </div>
            ))}
          </div>
        </details>
      </div>
    </CollapsibleSection>
  )
}

// ─── Warnings banner ─────────────────────────────────────────────────────────

function WarningsBanner({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null

  // Separate URL-only mode notices (blue) from regular warnings (amber)
  const urlOnlyWarnings = warnings.filter((w) => w.includes('URL-only mode') || w.includes('proxy servers were unable'))
  const regularWarnings = warnings.filter((w) => !urlOnlyWarnings.includes(w))

  return (
    <div className="space-y-2">
      {urlOnlyWarnings.length > 0 && (
        <div className="flex gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
          <AlertTriangle className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            {urlOnlyWarnings.map((w, i) => (
              <p key={i} className="text-xs text-blue-800">{w}</p>
            ))}
          </div>
        </div>
      )}
      {regularWarnings.length > 0 && (
        <div className="flex gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
          <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            {regularWarnings.map((w, i) => (
              <p key={i} className="text-xs text-amber-800">{w}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Top-level export ─────────────────────────────────────────────────────────

interface Props {
  result: AnalysisResult
}

export function AnalysisResults({ result }: Props) {
  return (
    <div className="space-y-4">
      <WarningsBanner warnings={result.warnings} />
      <WebsiteInfoSection  result={result} />
      <PagesSection        result={result} />
      <FormsSection        result={result} />
      <InteractiveElementsSection result={result} />
    </div>
  )
}

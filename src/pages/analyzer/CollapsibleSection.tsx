import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import clsx from 'clsx'

interface Props {
  title: string
  subtitle?: string
  badge?: ReactNode
  icon?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
  className?: string
}

export function CollapsibleSection({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = true,
  children,
  className,
}: Props) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className={clsx('bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          'w-full flex items-center gap-3 px-5 py-4 text-left',
          'hover:bg-slate-50 transition-colors focus-ring',
        )}
        aria-expanded={open}
      >
        {icon && (
          <span className="shrink-0 [&>svg]:h-4 [&>svg]:w-4 text-slate-500" aria-hidden="true">
            {icon}
          </span>
        )}

        <div className="flex-1 min-w-0">
          <span className="text-sm font-semibold text-slate-800">{title}</span>
          {subtitle && (
            <span className="text-xs text-slate-500 ml-2">{subtitle}</span>
          )}
        </div>

        {badge && <div className="shrink-0">{badge}</div>}

        <span className="shrink-0 text-slate-400" aria-hidden="true">
          {open
            ? <ChevronDown className="h-4 w-4" />
            : <ChevronRight className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  )
}

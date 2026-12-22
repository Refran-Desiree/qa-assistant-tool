import { type ReactNode } from 'react'
import clsx from 'clsx'

type Trend = 'up' | 'down' | 'neutral'

interface StatCardProps {
  label: string
  value: number | string
  icon: ReactNode
  iconColor?: string
  iconBg?: string
  trend?: Trend
  trendValue?: string
  trendLabel?: string
  className?: string
}

const trendStyles: Record<Trend, string> = {
  up:      'text-emerald-600',
  down:    'text-red-600',
  neutral: 'text-slate-500',
}

const trendIcons: Record<Trend, string> = {
  up:      '↑',
  down:    '↓',
  neutral: '→',
}

export function StatCard({
  label,
  value,
  icon,
  iconColor = 'text-brand-600',
  iconBg = 'bg-brand-50',
  trend,
  trendValue,
  trendLabel,
  className,
}: StatCardProps) {
  return (
    <div
      className={clsx(
        'bg-white rounded-xl border border-slate-200 shadow-sm p-5',
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>

          {trend && trendValue && (
            <p className={clsx('text-xs mt-2 font-medium', trendStyles[trend])}>
              <span>{trendIcons[trend]} {trendValue}</span>
              {trendLabel && <span className="text-slate-400 font-normal ml-1">{trendLabel}</span>}
            </p>
          )}
        </div>

        <div
          className={clsx(
            'shrink-0 flex items-center justify-center w-10 h-10 rounded-lg ml-3',
            iconBg,
          )}
          aria-hidden="true"
        >
          <span className={clsx('[&>svg]:h-5 [&>svg]:w-5', iconColor)}>{icon}</span>
        </div>
      </div>
    </div>
  )
}

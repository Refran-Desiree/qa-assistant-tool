import { type ReactNode } from 'react'
import clsx from 'clsx'

export type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'purple'

interface BadgeProps {
  children: ReactNode
  variant?: BadgeVariant
  size?: 'sm' | 'md'
  dot?: boolean
  className?: string
}

const variantStyles: Record<BadgeVariant, string> = {
  default:  'bg-brand-50 text-brand-700 ring-brand-200',
  success:  'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warning:  'bg-amber-50 text-amber-700 ring-amber-200',
  danger:   'bg-red-50 text-red-700 ring-red-200',
  info:     'bg-sky-50 text-sky-700 ring-sky-200',
  neutral:  'bg-slate-100 text-slate-600 ring-slate-200',
  purple:   'bg-purple-50 text-purple-700 ring-purple-200',
}

const dotStyles: Record<BadgeVariant, string> = {
  default:  'bg-brand-500',
  success:  'bg-emerald-500',
  warning:  'bg-amber-500',
  danger:   'bg-red-500',
  info:     'bg-sky-500',
  neutral:  'bg-slate-400',
  purple:   'bg-purple-500',
}

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  className,
}: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 font-medium ring-1 ring-inset rounded-full',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
        variantStyles[variant],
        className,
      )}
    >
      {dot && (
        <span className={clsx('status-dot', dotStyles[variant])} aria-hidden="true" />
      )}
      {children}
    </span>
  )
}

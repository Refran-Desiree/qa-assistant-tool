import { type ReactNode } from 'react'
import clsx from 'clsx'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  size = 'md',
}: EmptyStateProps) {
  const sizeStyles = {
    sm: { wrap: 'py-8',  icon: 'w-10 h-10', title: 'text-sm',  desc: 'text-xs' },
    md: { wrap: 'py-12', icon: 'w-12 h-12', title: 'text-sm',  desc: 'text-sm' },
    lg: { wrap: 'py-16', icon: 'w-16 h-16', title: 'text-base', desc: 'text-sm' },
  }[size]

  return (
    <div className={clsx('flex flex-col items-center justify-center text-center', sizeStyles.wrap, className)}>
      <div
        className={clsx(
          'flex items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-4',
          sizeStyles.icon,
        )}
        aria-hidden="true"
      >
        <span className="[&>svg]:h-6 [&>svg]:w-6">{icon}</span>
      </div>

      <h3 className={clsx('font-semibold text-slate-700', sizeStyles.title)}>{title}</h3>

      {description && (
        <p className={clsx('text-slate-500 mt-1 max-w-xs', sizeStyles.desc)}>{description}</p>
      )}

      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

import { type ReactNode } from 'react'
import clsx from 'clsx'

interface CardProps {
  children: ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
  border?: boolean
  hover?: boolean
}

interface CardHeaderProps {
  children: ReactNode
  className?: string
  action?: ReactNode
}

interface CardTitleProps {
  children: ReactNode
  className?: string
  subtitle?: string
}

const paddingStyles = {
  none: '',
  sm:   'p-4',
  md:   'p-5',
  lg:   'p-6',
}

export function Card({ children, className, padding = 'md', border = true, hover = false }: CardProps) {
  return (
    <div
      className={clsx(
        'bg-white rounded-xl',
        border && 'border border-slate-200',
        hover && 'hover:shadow-md transition-shadow cursor-pointer',
        'shadow-sm',
        paddingStyles[padding],
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CardHeader({ children, className, action }: CardHeaderProps) {
  return (
    <div className={clsx('flex items-center justify-between mb-4', className)}>
      <div className="flex-1">{children}</div>
      {action && <div className="ml-4 shrink-0">{action}</div>}
    </div>
  )
}

export function CardTitle({ children, className, subtitle }: CardTitleProps) {
  return (
    <div className={className}>
      <h3 className="text-sm font-semibold text-slate-800">{children}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
  )
}

export function CardDivider() {
  return <hr className="border-slate-100 my-4" />
}

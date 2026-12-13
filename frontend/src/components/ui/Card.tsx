import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/helpers'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg'
  variant?: 'glass' | 'elevated' | 'solid'
}

const paddings = { none: '', sm: 'p-3', md: 'p-5', lg: 'p-8' }
const variants = {
  glass: 'glass',
  elevated: 'glass shadow-lg shadow-black/30',
  solid: 'bg-surface border border-border',
}

export function Card({ className, padding = 'md', variant = 'glass', children, ...props }: CardProps) {
  return (
    <div
      className={cn('rounded-xl', variants[variant], paddings[padding], className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mb-3 flex items-center justify-between', className)} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ className, children, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('text-sm font-semibold text-gray-200', className)} {...props}>
      {children}
    </h3>
  )
}

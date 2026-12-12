import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  primary:
    'bg-midnight text-paper hover:bg-midnight/90 disabled:bg-midnight/40 disabled:text-paper/70',
  secondary:
    'border border-midnight/25 bg-transparent text-midnight hover:bg-midnight/10 disabled:opacity-50',
  danger: 'bg-flamingo text-ink hover:bg-flamingo/90 disabled:bg-flamingo/50',
  ghost: 'text-midnight hover:bg-midnight/10 disabled:opacity-50',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-sm px-4 py-2 font-semibold motion-safe:transition-colors disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

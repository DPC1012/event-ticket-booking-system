import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  primary:
    'bg-midnight text-paper hover:bg-midnight/90 disabled:bg-midnight/60 disabled:text-paper',
  secondary:
    'border border-midnight/25 bg-transparent text-midnight hover:bg-midnight/10 disabled:opacity-70',
  danger: 'bg-error text-paper hover:bg-error/90 disabled:bg-error/80',
  ghost: 'text-midnight hover:bg-midnight/10 disabled:opacity-70',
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

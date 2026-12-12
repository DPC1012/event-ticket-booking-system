import type { ReactNode } from 'react'

type Tone = 'neutral' | 'butter' | 'success' | 'danger' | 'muted'

const tones: Record<Tone, string> = {
  neutral: 'bg-midnight/10 text-midnight',
  butter: 'bg-butter/30 text-ink',
  success: 'bg-midnight/10 text-midnight',
  danger: 'bg-flamingo/15 text-[#A3203A]',
  muted: 'bg-ink/10 text-ink/75',
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

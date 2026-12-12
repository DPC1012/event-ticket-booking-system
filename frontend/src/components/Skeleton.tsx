interface SkeletonProps {
  label?: string
  layout?: 'stack' | 'grid'
}

export function Skeleton({ label = 'Loading', layout = 'stack' }: SkeletonProps) {
  const placeholders = layout === 'grid' ? [0, 1, 2, 3] : [0, 1, 2]

  return (
    <div
      role="status"
      aria-label={label}
      className={layout === 'grid' ? 'grid gap-5 sm:grid-cols-2' : 'space-y-4'}
    >
      <span className="sr-only">{label}</span>
      {placeholders.map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex overflow-hidden rounded-sm border border-line bg-white/40"
        >
          <div className="w-11 motion-safe:animate-pulse bg-midnight/15" />
          <div className="stub-perforation relative flex-1 space-y-3 p-5">
            <span className="stub-notch absolute -left-[9px] -top-2 h-4 w-4 rounded-full border border-line" />
            <span className="stub-notch absolute -bottom-2 -left-[9px] h-4 w-4 rounded-full border border-line" />
            <div className="h-4 w-1/3 motion-safe:animate-pulse rounded-sm bg-ink/10" />
            <div className="h-5 w-2/3 motion-safe:animate-pulse rounded-sm bg-ink/10" />
            <div className="h-4 w-1/2 motion-safe:animate-pulse rounded-sm bg-ink/10" />
            {layout === 'grid' && (
              <div className="flex items-end justify-between gap-4 pt-2">
                <div className="space-y-2">
                  <div className="h-5 w-16 motion-safe:animate-pulse rounded-sm bg-ink/10" />
                  <div className="h-4 w-20 motion-safe:animate-pulse rounded-sm bg-ink/10" />
                </div>
                <div className="h-11 w-24 motion-safe:animate-pulse rounded-sm bg-ink/10" />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

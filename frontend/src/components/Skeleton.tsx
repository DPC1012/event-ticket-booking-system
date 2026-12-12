export function Skeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex overflow-hidden rounded-sm border border-line bg-white/40"
        >
          <div className="w-11 animate-pulse bg-midnight/15" />
          <div className="flex-1 space-y-3 p-5">
            <div className="h-4 w-1/3 animate-pulse rounded-sm bg-ink/10" />
            <div className="h-5 w-2/3 animate-pulse rounded-sm bg-ink/10" />
            <div className="h-4 w-1/2 animate-pulse rounded-sm bg-ink/10" />
          </div>
        </div>
      ))}
    </div>
  )
}

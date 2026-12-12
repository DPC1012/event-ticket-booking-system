export function LoadingScreen() {
  return (
    <div role="status" className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
      <span
        aria-hidden="true"
        className="h-10 w-16 motion-safe:animate-pulse rounded-sm bg-midnight/15"
      />
      <p className="text-sm font-medium text-ink/70">Loading</p>
    </div>
  )
}

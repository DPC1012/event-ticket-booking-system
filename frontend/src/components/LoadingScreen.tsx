export function LoadingScreen() {
  return (
    <div role="status" className="flex min-h-[40vh] items-center justify-center">
      <span className="sr-only">Loading</span>
      <span
        aria-hidden="true"
        className="h-10 w-16 animate-pulse rounded-sm bg-midnight/15"
      />
    </div>
  )
}

import { Button } from './Button'

interface ErrorStateProps {
  message: string
  onRetry?: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-sm border border-flamingo bg-flamingo/10 px-6 py-8 text-center"
    >
      <p className="font-display text-xl">Something went wrong</p>
      <p className="mx-auto mt-2 max-w-sm text-ink/75">{message}</p>
      {onRetry && (
        <Button type="button" variant="secondary" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

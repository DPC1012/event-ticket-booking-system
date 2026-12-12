import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-16">
      <h1 className="text-4xl">Page not found</h1>
      <p className="mt-3 text-ink/70">
        That page is not part of the programme. Head back to what's on.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-sm bg-midnight px-4 py-2.5 font-semibold text-paper hover:bg-midnight/90"
      >
        Go to events
      </Link>
    </div>
  )
}

import { useState } from 'react'
import type { EventFilters } from '../../api/events'
import { Button } from '../../components/Button'
import { Field } from '../../components/Field'

const categorySuggestions = ['concert', 'conference', 'sports', 'theatre']

interface SearchFiltersProps {
  value: EventFilters
  onChange: (next: EventFilters) => void
  onReset: () => void
}

export function SearchFilters({ value, onChange, onReset }: SearchFiltersProps) {
  const [open, setOpen] = useState(false)

  function update(field: keyof EventFilters, next: string) {
    onChange({ ...value, [field]: next })
  }

  return (
    <form
      aria-label="Filters"
      className="space-y-4"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg">Filters</h2>
        <Button type="button" variant="ghost" onClick={onReset} className="px-2 py-1 text-sm">
          Reset filters
        </Button>
      </div>

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center justify-between text-sm font-semibold text-midnight lg:hidden"
      >
        {open ? 'Hide filters' : 'Show filters'}
        <svg
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div className={`mt-4 space-y-4 ${open ? 'block' : 'hidden'} lg:block`}>
          <Field
            label="Name"
            type="search"
            value={value.name ?? ''}
            onChange={(event) => update('name', event.target.value)}
          />

          <Field
            label="Venue"
            type="search"
            value={value.venue ?? ''}
            onChange={(event) => update('venue', event.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="filter-category" className="block text-sm font-semibold text-ink">
              Category
            </label>
            <input
              id="filter-category"
              list="category-suggestions"
              placeholder="concert, theatre…"
              value={value.category ?? ''}
              onChange={(event) => update('category', event.target.value)}
              className="w-full rounded-sm border border-line bg-white/70 px-3 py-2.5 text-ink placeholder:text-ink/70 focus:border-midnight"
            />
            <datalist id="category-suggestions">
              {categorySuggestions.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="From"
              type="date"
              value={value.dateFrom ?? ''}
              onChange={(event) => update('dateFrom', event.target.value)}
            />
            <Field
              label="To"
              type="date"
              value={value.dateTo ?? ''}
              onChange={(event) => update('dateTo', event.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Min price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              value={value.minPrice ?? ''}
              onChange={(event) => update('minPrice', event.target.value)}
            />
            <Field
              label="Max price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="100"
              value={value.maxPrice ?? ''}
              onChange={(event) => update('maxPrice', event.target.value)}
            />
          </div>
      </div>
    </form>
  )
}

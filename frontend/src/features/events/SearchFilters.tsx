import { useState } from 'react'
import type { EventFilters } from '../../api/events'
import { Button } from '../../components/Button'
import { Field } from '../../components/Field'

const categorySuggestions = ['concert', 'comedy', 'theatre', 'talk']

interface SearchFiltersProps {
  value: EventFilters
  onChange: (next: EventFilters) => void
  onReset: () => void
}

export function SearchFilters({ value, onChange, onReset }: SearchFiltersProps) {
  const [open, setOpen] = useState(false)

  const dateError =
    value.dateFrom && value.dateTo && value.dateFrom > value.dateTo
      ? 'From date is after To date'
      : undefined
  const minPrice = Number(value.minPrice)
  const maxPrice = Number(value.maxPrice)
  const priceError =
    value.minPrice &&
    value.maxPrice &&
    Number.isFinite(minPrice) &&
    Number.isFinite(maxPrice) &&
    minPrice > maxPrice
      ? 'Min price is above Max price'
      : undefined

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
        aria-controls="filters-panel"
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center justify-between text-sm font-semibold text-midnight lg:hidden"
      >
        {open ? 'Hide filters' : 'Show filters'}
        <svg
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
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

      <div id="filters-panel" className={`space-y-4 ${open ? 'block' : 'hidden'} lg:block`}>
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

          <Field
            id="filter-category"
            label="Category"
            list="category-suggestions"
            placeholder="concert, theatre…"
            value={value.category ?? ''}
            onChange={(event) => update('category', event.target.value)}
          />

          <Field
            label="From"
            type="date"
            error={dateError}
            value={value.dateFrom ?? ''}
            onChange={(event) => update('dateFrom', event.target.value)}
          />
          <Field
            label="To"
            type="date"
            value={value.dateTo ?? ''}
            onChange={(event) => update('dateTo', event.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Min price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              error={priceError}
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

      <datalist id="category-suggestions">
        {categorySuggestions.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
    </form>
  )
}

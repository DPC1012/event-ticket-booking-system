import { useId, type InputHTMLAttributes } from 'react'

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

export function Field({ label, error, hint, id, className = '', ...input }: FieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const messageId = `${fieldId}-message`

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`w-full rounded-sm border border-line bg-white/70 px-3 py-2.5 text-ink placeholder:text-ink/60 focus:border-midnight focus:outline-none ${className}`}
        {...input}
      />
      {hint && !error && (
        <p id={messageId} className="text-xs text-ink/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={messageId} role="alert" className="text-sm font-medium text-[#A3203A]">
          {error}
        </p>
      )}
    </div>
  )
}

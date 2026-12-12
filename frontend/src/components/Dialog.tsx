import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface DialogProps {
  open?: boolean
  onClose: () => void
  labelledBy: string
  children: ReactNode
}

export function Dialog({ open = true, onClose, labelledBy, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current

    if (!dialog) return

    const returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null

    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }

    if (!open && dialog.open) {
      dialog.close()
    }

    return () => {
      if (dialog.open) {
        dialog.close()
      }
      returnFocusTo?.focus()
    }
  }, [open])

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }

    if (event.key !== 'Tab') return

    const dialog = ref.current

    if (!dialog) return

    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))

    if (focusable.length === 0) return

    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onKeyDown={handleKeyDown}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose()
        }
      }}
      className="m-auto max-h-[90dvh] w-[min(92vw,520px)] overflow-y-auto rounded-sm border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-midnight/45"
    >
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  )
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

/** A button that opens a small menu; closes on outside click, Escape, or when an item is chosen. */
export function Dropdown(props: {
  label: ReactNode
  className?: string
  align?: 'left' | 'right'
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`dropdown ${props.className ?? ''}`} ref={ref}>
      <button type="button" className="dropdown-toggle" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {props.label} <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div className={`dropdown-menu ${props.align === 'right' ? 'right' : ''}`} role="menu">
          {props.children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

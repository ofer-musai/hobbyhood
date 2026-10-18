import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  children: ReactNode
  onClose: () => void
  className?: string
  busy?: boolean
  closeLabel?: string
}

export default function Dialog({ title, children, onClose, className = '', busy = false, closeLabel = 'Close' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} aria-labelledby={titleId} className={`dialog ${className}`}
    onCancel={event => { if (busy) event.preventDefault(); else onClose() }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div className="dialog-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} disabled={busy} title={closeLabel} aria-label={closeLabel}><X size={21} /></button></div>
    {children}
  </dialog>
}
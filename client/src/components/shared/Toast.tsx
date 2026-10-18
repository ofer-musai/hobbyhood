import { Check, X } from 'lucide-react'

export default function Toast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return message && <div className="toast" role="status"><Check size={17} />{message}<button title="Dismiss notification" aria-label="Dismiss notification" onClick={onDismiss}><X size={15} /></button></div>
}
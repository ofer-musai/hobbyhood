import { LoaderCircle, Trash2 } from 'lucide-react'
import Dialog from './Dialog'

export default function ConfirmDialog({ title, message, busy, onClose, onConfirm }: { title: string; message: string; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  return <Dialog title={title} onClose={onClose} busy={busy}><p className="confirm-message">{message}</p><div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={onClose}>Keep it</button><button className="button danger" disabled={busy} onClick={onConfirm}>{busy ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}Confirm</button></div></Dialog>
}
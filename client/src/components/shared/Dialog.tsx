import type { ReactNode } from 'react'
import { Modal } from '@mantine/core'

interface DialogProps {
    title: string
    children: ReactNode
    onClose: () => void
    size?: number | string
    busy?: boolean
    closeLabel?: string
}

const Dialog = ({ title, children, onClose, size, busy = false, closeLabel = 'Close' }: DialogProps) => {
    return (
        <Modal
            opened
            title={title}
            size={size}
            onClose={() => {
                if (!busy) onClose()
            }}
            closeOnClickOutside={!busy}
            closeOnEscape={!busy}
            closeButtonProps={{ 'aria-label': closeLabel, title: closeLabel, disabled: busy }}
        >
            {children}
        </Modal>
    )
}

export default Dialog

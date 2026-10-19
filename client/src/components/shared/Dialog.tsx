import type { ReactNode } from 'react'
import { Modal } from '@mantine/core'

interface Props {
    title: string
    children: ReactNode
    onClose: () => void
    size?: number | string
    busy?: boolean
    closeLabel?: string
}

export default function Dialog({
    title,
    children,
    onClose,
    size,
    busy = false,
    closeLabel = 'Close',
}: Props) {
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

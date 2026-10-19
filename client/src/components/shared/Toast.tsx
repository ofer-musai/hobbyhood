import { Notification } from '@mantine/core'
import { Check } from 'lucide-react'

const Toast = ({ message, onDismiss }: { message: string; onDismiss: () => void }) => {
    if (!message) return null

    return (
        <Notification
            role="status"
            icon={<Check size={17} />}
            withBorder
            onClose={onDismiss}
            closeButtonProps={{
                'aria-label': 'Dismiss notification',
                title: 'Dismiss notification',
            }}
            pos="fixed"
            bottom={{ base: 80, xs: 25 }}
            left="50%"
            maw="calc(100% - 32px)"
            style={{ transform: 'translateX(-50%)', zIndex: 2000 }}
        >
            {message}
        </Notification>
    )
}

export default Toast

import { Button, Group, Text } from '@mantine/core'
import { Trash2 } from 'lucide-react'
import Dialog from './Dialog'

type ConfirmDialogProps = {
    title: string
    message: string
    busy: boolean
    onClose: () => void
    onConfirm: () => void
}

const ConfirmDialog = ({ title, message, busy, onClose, onConfirm }: ConfirmDialogProps) => {
    return (
        <Dialog title={title} onClose={onClose} busy={busy}>
            <Text fz="sm" c="dimmed">
                {message}
            </Text>
            <Group justify="flex-end" gap={9} mt={24}>
                <Button variant="default" disabled={busy} onClick={onClose}>
                    Keep it
                </Button>
                <Button color="red" loading={busy} leftSection={<Trash2 size={15} />} onClick={onConfirm}>
                    Confirm
                </Button>
            </Group>
        </Dialog>
    )
}

export default ConfirmDialog

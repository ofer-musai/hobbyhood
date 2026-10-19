import { Paper, Stack, Text } from '@mantine/core'
import Brand from '../shared/Brand'
import Dialog from '../shared/Dialog'

type AboutDialogProps = { onClose: () => void }

const AboutDialog = ({ onClose }: AboutDialogProps) => {
    return (
        <Dialog title="A little closer, together." onClose={onClose}>
            <Stack gap={18} py={5}>
                <Brand size={24} />
                {import.meta.env.DEV && (
                    <Paper bg="#f4f7ef" p={14} fz="xs">
                        This development community contains fictional groups and sample accounts in Tel Aviv.
                    </Paper>
                )}
                <Text fz="sm" c="dimmed">
                    Meet in public places. Keep personal addresses, payment information, and other sensitive details out
                    of group chat.
                </Text>
                <Text fz="sm" c="dimmed">
                    Contact the group owner about membership or messages that concern you.
                </Text>
            </Stack>
        </Dialog>
    )
}

export default AboutDialog

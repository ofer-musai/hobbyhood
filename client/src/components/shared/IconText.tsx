import type { ReactNode } from 'react'
import { Box, Group, type GroupProps } from '@mantine/core'
import type { LucideIcon } from 'lucide-react'

type IconTextProps = GroupProps & { icon: LucideIcon; size?: number; children: ReactNode }

const IconText = ({ icon: Icon, size = 14, children, ...props }: IconTextProps) => {
    return (
        <Group gap={6} wrap="nowrap" {...props}>
            <Icon size={size} style={{ flexShrink: 0 }} aria-hidden="true" />
            <Box component="span" miw={0}>
                {children}
            </Box>
        </Group>
    )
}

export default IconText

import type { ReactNode } from 'react'
import { Text } from '@mantine/core'
import { accent } from '../../app/theme'

const Eyebrow = ({ children, c = accent }: { children: ReactNode; c?: string }) => {
    return (
        <Text component="span" display="block" fz={11} fw={700} c={c}>
            {children}
        </Text>
    )
}

export default Eyebrow

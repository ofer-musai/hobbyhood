import { Group, Text, ThemeIcon } from '@mantine/core'
import { Sparkles } from 'lucide-react'

export default function Brand({
    inverted = false,
    size = 25,
}: {
    inverted?: boolean
    size?: number
}) {
    return (
        <Group gap={9} wrap="nowrap" c={inverted ? 'white' : undefined}>
            <ThemeIcon
                size={size + 9}
                radius="md"
                variant={inverted ? 'white' : 'filled'}
                style={{ transform: 'rotate(-7deg)' }}
            >
                <Sparkles
                    size={Math.round(size * 0.9)}
                    strokeWidth={2.2}
                    style={{ transform: 'rotate(7deg)' }}
                />
            </ThemeIcon>
            <Text ff="heading" fw={800} fz={size} lh={1}>
                hobbyhood
                <Text span inherit c={inverted ? 'lime.1' : 'forest.7'}>
                    .
                </Text>
            </Text>
        </Group>
    )
}

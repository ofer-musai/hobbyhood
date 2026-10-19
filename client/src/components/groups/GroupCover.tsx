import { useState } from 'react'
import { Badge, Box, Center, Image } from '@mantine/core'
import { groupImage } from '../../utils/groups'
import HobbyIcon from '../shared/HobbyIcon'

interface Props {
    hobby: string
    name: string
    w?: number | string | Record<string, number>
    h?: number | string | Record<string, number>
    radius?: number
    badge?: boolean
}

export default function GroupCover({ hobby, name, w, h, radius = 0, badge = false }: Props) {
    const [failedSource, setFailedSource] = useState('')
    const source = groupImage(hobby)
    return (
        <Box
            pos="relative"
            w={w}
            h={h}
            bg="#dce8df"
            style={{
                aspectRatio: h ? undefined : '16 / 9',
                borderRadius: radius,
                overflow: 'hidden',
                flexShrink: 0,
            }}
        >
            {failedSource !== source ? (
                <Image
                    src={source}
                    alt={`${hobby} group: ${name}`}
                    h="100%"
                    w="100%"
                    fit="cover"
                    onError={() => setFailedSource(source)}
                />
            ) : (
                <Center
                    h="100%"
                    c="#5f826e"
                    style={{
                        background:
                            'repeating-linear-gradient(135deg, #e6ede7 0 24px, #dce7df 24px 48px)',
                    }}
                >
                    <HobbyIcon hobby={hobby} size={36} />
                </Center>
            )}
            {badge && (
                <Badge
                    pos="absolute"
                    left={14}
                    bottom={13}
                    variant="white"
                    color="dark"
                    radius="sm"
                    tt="none"
                    fw={500}
                    leftSection={<HobbyIcon hobby={hobby} size={13} />}
                >
                    {hobby}
                </Badge>
            )}
        </Box>
    )
}

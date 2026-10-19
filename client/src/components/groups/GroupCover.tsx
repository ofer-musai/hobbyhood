import { useState } from 'react'
import { Badge, Box, Center, Image } from '@mantine/core'
import { groupImage } from '../../utils/groups'
import HobbyIcon from '../shared/HobbyIcon'

interface GroupCoverProps {
    hobby: string
    name: string
    w?: number | string | Record<string, number>
    h?: number | string | Record<string, number>
    radius?: number
    badge?: boolean
}

type CoverImageProps = Pick<GroupCoverProps, 'hobby' | 'name'>

const CoverImage = ({ hobby, name }: CoverImageProps) => {
    const [failedSource, setFailedSource] = useState('')
    const source = groupImage(hobby)

    if (failedSource === source) {
        return (
            <Center
                h="100%"
                c="#5f826e"
                style={{
                    background: 'repeating-linear-gradient(135deg, #e6ede7 0 24px, #dce7df 24px 48px)',
                }}
            >
                <HobbyIcon hobby={hobby} size={36} />
            </Center>
        )
    }

    return (
        <Image
            src={source}
            alt={`${hobby} group: ${name}`}
            h="100%"
            w="100%"
            fit="cover"
            onError={() => setFailedSource(source)}
        />
    )
}

const GroupCover = ({ hobby, name, w, h, radius = 0, badge = false }: GroupCoverProps) => {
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
            <CoverImage hobby={hobby} name={name} />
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

export default GroupCover

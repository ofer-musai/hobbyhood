import { Avatar as MantineAvatar } from '@mantine/core'
import type { Profile } from '../../api/communityApi'

export default function Avatar({ profile, size = 42 }: { profile: Profile; size?: number }) {
    return (
        <MantineAvatar
            src={profile.avatar || null}
            alt={profile.name}
            name={profile.name}
            color="forest"
            size={size}
            radius="xl"
        />
    )
}

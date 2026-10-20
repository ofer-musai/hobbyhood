import { Avatar as MantineAvatar } from '@mantine/core'
import type { PublicProfile } from '../../api/communityApi'

type AvatarProps = { profile: PublicProfile; size?: number }

const Avatar = ({ profile, size = 42 }: AvatarProps) => {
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

export default Avatar

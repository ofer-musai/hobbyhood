import { PasswordInput, TextInput, Stack, Text } from '@mantine/core'
import type { ProfileInput } from '../../api/communityApi'
import ProfileForm from '../profile/ProfileForm'

type AuthFieldsProps = {
    register: boolean
    email: string
    password: string
    profile: ProfileInput
    onEmailChange: (email: string) => void
    onPasswordChange: (password: string) => void
    onProfileChange: (profile: ProfileInput) => void
}

const AuthFields = (props: AuthFieldsProps) => {
    const { register, email, password, profile, onEmailChange, onPasswordChange, onProfileChange } = props
    return (
        <>
            {register && (
                <Stack gap="sm">
                    <Text size="xs" c="dimmed">
                        Your name, bio, hobbies, and location text are shared in the community. Use a neighborhood, not
                        a home address. Personal coordinates remain private.
                    </Text>
                    <ProfileForm value={profile} onChange={onProfileChange} />
                </Stack>
            )}
            <TextInput
                label="Email address"
                size="md"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                maxLength={254}
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
            />
            <PasswordInput
                label="Password"
                size="md"
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'At least 12 characters' : 'Your password'}
                required
                minLength={register ? 12 : 1}
                maxLength={128}
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
            />
        </>
    )
}

export default AuthFields

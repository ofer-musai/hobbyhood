import { PasswordInput, TextInput } from '@mantine/core'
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
            {register && <ProfileForm value={profile} onChange={onProfileChange} />}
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
                placeholder={register ? 'At least 10 characters' : 'Your password'}
                required
                minLength={register ? 10 : 1}
                maxLength={128}
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
            />
        </>
    )
}

export default AuthFields

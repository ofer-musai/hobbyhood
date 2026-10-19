import { useState } from 'react'
import { Alert, Chip, Fieldset, Group, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { defaultHobbies, locations, type ProfileInput } from '../../api/communityApi'
import useGeolocation from '../../hooks/useGeolocation'
import ProfileLocationFields from './ProfileLocationFields'

interface ProfileFormProps {
    value: ProfileInput
    onChange: (profile: ProfileInput) => void
    hobbies?: string[]
}

const useProfileForm = ({ value, onChange }: ProfileFormProps) => {
    const [locationError, setLocationError] = useState('')
    const update = (patch: Partial<ProfileInput>) => onChange({ ...value, ...patch })
    const { locating, locate } = useGeolocation({
        precision: 4,
        onStart: () => setLocationError(''),
        onLocated: (coordinates) => update({ ...coordinates, location: 'My current location' }),
        onError: (reason) =>
            setLocationError(
                reason === 'unavailable'
                    ? 'Location is unavailable in this browser. Enter coordinates below.'
                    : 'Location access was unavailable. Choose an area or enter coordinates.',
            ),
    })
    const selectArea = (name: string) => {
        const location = locations.find((area) => area.name === name)
        if (location) update({ location: location.name, latitude: location.latitude, longitude: location.longitude })
    }
    return { locating, locationError, update, locate, selectArea }
}

type PersonalDetailsProps = {
    value: Pick<ProfileInput, 'name' | 'bio'>
    onChange: (changes: Partial<ProfileInput>) => void
}

const PersonalDetails = ({ value, onChange }: PersonalDetailsProps) => {
    return (
        <>
            <TextInput
                label="Full name"
                required
                maxLength={80}
                value={value.name}
                onChange={(event) => onChange({ name: event.target.value })}
                placeholder="Your name"
                autoComplete="name"
            />
            <Textarea
                label="About you"
                maxLength={500}
                value={value.bio}
                onChange={(event) => onChange({ bio: event.target.value })}
                placeholder="What does a good weekend look like?"
                rows={3}
            />
        </>
    )
}

type ProfileHobbiesProps = { selected: string[]; hobbies: string[]; onChange: (hobbies: string[]) => void }

const ProfileHobbies = ({ selected, hobbies, onChange }: ProfileHobbiesProps) => {
    return (
        <Fieldset
            variant="unstyled"
            legend={
                <Text span fz="sm" fw={500}>
                    Your hobbies{' '}
                    <Text span fz="xs" c="dimmed">
                        {selected.length}/8 selected
                    </Text>
                </Text>
            }
        >
            <Chip.Group multiple value={selected} onChange={onChange}>
                <Group gap={7} mt={8}>
                    {hobbies.map((hobby) => (
                        <Chip
                            key={hobby}
                            value={hobby}
                            size="xs"
                            disabled={!selected.includes(hobby) && selected.length >= 8}
                        >
                            {hobby}
                        </Chip>
                    ))}
                </Group>
            </Chip.Group>
        </Fieldset>
    )
}

const ProfileForm = (props: ProfileFormProps) => {
    const { value, hobbies = defaultHobbies } = props
    const { locating, locationError, update, locate, selectArea } = useProfileForm(props)
    return (
        <Stack gap={14}>
            <PersonalDetails value={value} onChange={update} />
            <ProfileLocationFields
                value={value}
                onChange={update}
                locating={locating}
                onLocate={locate}
                onAreaChange={selectArea}
            />
            {locationError && <Alert color="red">{locationError}</Alert>}
            <ProfileHobbies selected={value.hobbies} hobbies={hobbies} onChange={(hobbies) => update({ hobbies })} />
        </Stack>
    )
}

export default ProfileForm

import { useState } from 'react'
import {
    Accordion,
    Alert,
    Button,
    Chip,
    Fieldset,
    Group,
    NativeSelect,
    NumberInput,
    SimpleGrid,
    Stack,
    Text,
    TextInput,
    Textarea,
} from '@mantine/core'
import { LocateFixed, MapPin } from 'lucide-react'
import { defaultHobbies, locations, type ProfileInput } from '../../api/communityApi'
import IconText from '../shared/IconText'

interface Props {
    value: ProfileInput
    onChange: (profile: ProfileInput) => void
    hobbies?: string[]
}

const ProfileForm = ({ value, onChange, hobbies = defaultHobbies }: Props) => {
    const [locating, setLocating] = useState(false)
    const [locationError, setLocationError] = useState('')
    const update = (patch: Partial<ProfileInput>) => onChange({ ...value, ...patch })
    const locate = () => {
        if (!navigator.geolocation) {
            setLocationError('Location is unavailable in this browser. Enter coordinates below.')
            return
        }
        setLocating(true)
        setLocationError('')
        navigator.geolocation.getCurrentPosition(
            (position) => {
                update({
                    latitude: Number(position.coords.latitude.toFixed(4)),
                    longitude: Number(position.coords.longitude.toFixed(4)),
                    location: 'My current location',
                })
                setLocating(false)
            },
            () => {
                setLocationError(
                    'Location access was unavailable. Choose an area or enter coordinates.',
                )
                setLocating(false)
            },
            { timeout: 12000 },
        )
    }

    return (
        <Stack gap={14}>
            <TextInput
                label="Full name"
                required
                maxLength={80}
                value={value.name}
                onChange={(event) => update({ name: event.target.value })}
                placeholder="Your name"
                autoComplete="name"
            />
            <Textarea
                label="About you"
                maxLength={500}
                value={value.bio}
                onChange={(event) => update({ bio: event.target.value })}
                placeholder="What does a good weekend look like?"
                rows={3}
            />
            <Stack gap={6}>
                <Group justify="space-between" gap={8}>
                    <IconText icon={MapPin} size={15} fz="sm" fw={500}>
                        Your area
                    </IconText>
                    <Button
                        variant="subtle"
                        size="compact-xs"
                        loading={locating}
                        leftSection={<LocateFixed size={14} />}
                        onClick={locate}
                    >
                        Use my location
                    </Button>
                </Group>
                <NativeSelect
                    aria-label="Choose an area"
                    value={
                        locations.some((location) => location.name === value.location)
                            ? value.location
                            : ''
                    }
                    onChange={(event) => {
                        const location = locations.find(
                            (location) => location.name === event.target.value,
                        )
                        if (location)
                            update({
                                location: location.name,
                                latitude: location.latitude,
                                longitude: location.longitude,
                            })
                    }}
                    data={[
                        { value: '', label: 'Custom location', disabled: true },
                        ...locations.map((location) => location.name),
                    ]}
                />
            </Stack>
            <Accordion
                variant="unstyled"
                chevronPosition="left"
                styles={{
                    control: { paddingInline: 0 },
                    label: { paddingBlock: 4 },
                    content: { paddingInline: 0 },
                }}
            >
                <Accordion.Item value="coordinates">
                    <Accordion.Control>
                        <Text fz="xs" c="dimmed">
                            Location details
                        </Text>
                    </Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap={12}>
                            <TextInput
                                label="Area name"
                                required
                                maxLength={120}
                                value={value.location}
                                onChange={(event) => update({ location: event.target.value })}
                            />
                            <SimpleGrid cols={2} spacing={12}>
                                <NumberInput
                                    label="Latitude"
                                    required
                                    min={-90}
                                    max={90}
                                    hideControls
                                    value={value.latitude}
                                    onChange={(latitude) => update({ latitude: Number(latitude) })}
                                />
                                <NumberInput
                                    label="Longitude"
                                    required
                                    min={-180}
                                    max={180}
                                    hideControls
                                    value={value.longitude}
                                    onChange={(longitude) =>
                                        update({ longitude: Number(longitude) })
                                    }
                                />
                            </SimpleGrid>
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
            </Accordion>
            {locationError && <Alert color="red">{locationError}</Alert>}
            <Fieldset
                variant="unstyled"
                legend={
                    <Text span fz="sm" fw={500}>
                        Your hobbies{' '}
                        <Text span fz="xs" c="dimmed">
                            {value.hobbies.length}/8 selected
                        </Text>
                    </Text>
                }
            >
                <Chip.Group
                    multiple
                    value={value.hobbies}
                    onChange={(hobbies) => update({ hobbies })}
                >
                    <Group gap={7} mt={8}>
                        {hobbies.map((hobby) => (
                            <Chip
                                key={hobby}
                                value={hobby}
                                size="xs"
                                disabled={
                                    !value.hobbies.includes(hobby) && value.hobbies.length >= 8
                                }
                            >
                                {hobby}
                            </Chip>
                        ))}
                    </Group>
                </Chip.Group>
            </Fieldset>
        </Stack>
    )
}

export default ProfileForm

import { Accordion, Button, Group, NativeSelect, NumberInput, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { LocateFixed, MapPin } from 'lucide-react'
import { locations, type ProfileInput } from '../../api/communityApi'
import IconText from '../shared/IconText'

type ProfileLocation = Pick<ProfileInput, 'location' | 'latitude' | 'longitude'>
type ProfileCoordinatesProps = {
    value: ProfileLocation
    onChange: (changes: Partial<ProfileLocation>) => void
}
type ProfileLocationFieldsProps = ProfileCoordinatesProps & {
    locating: boolean
    onLocate: () => void
    onAreaChange: (name: string) => void
}

const ProfileCoordinates = ({ value, onChange }: ProfileCoordinatesProps) => {
    return (
        <Accordion
            variant="unstyled"
            chevronPosition="left"
            styles={{ control: { paddingInline: 0 }, label: { paddingBlock: 4 }, content: { paddingInline: 0 } }}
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
                            onChange={(event) => onChange({ location: event.target.value })}
                        />
                        <SimpleGrid cols={2} spacing={12}>
                            <NumberInput
                                label="Latitude"
                                required
                                min={-90}
                                max={90}
                                hideControls
                                value={value.latitude}
                                onChange={(latitude) => onChange({ latitude: Number(latitude) })}
                            />
                            <NumberInput
                                label="Longitude"
                                required
                                min={-180}
                                max={180}
                                hideControls
                                value={value.longitude}
                                onChange={(longitude) => onChange({ longitude: Number(longitude) })}
                            />
                        </SimpleGrid>
                    </Stack>
                </Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    )
}

const ProfileLocationFields = (props: ProfileLocationFieldsProps) => {
    const { value, onChange, locating, onLocate, onAreaChange } = props
    return (
        <>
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
                        onClick={onLocate}
                    >
                        Use my location
                    </Button>
                </Group>
                <NativeSelect
                    aria-label="Choose an area"
                    value={locations.some((location) => location.name === value.location) ? value.location : ''}
                    onChange={(event) => onAreaChange(event.target.value)}
                    data={[
                        { value: '', label: 'Custom location', disabled: true },
                        ...locations.map((location) => location.name),
                    ]}
                />
            </Stack>
            <ProfileCoordinates value={value} onChange={onChange} />
        </>
    )
}

export default ProfileLocationFields

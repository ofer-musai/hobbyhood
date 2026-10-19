import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, Group, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { CalendarDays, MapPin, Users } from 'lucide-react'
import { divIcon, type Popup as LeafletPopup } from 'leaflet'
import { MapContainer, Marker, Popup, Tooltip, useMap } from 'react-leaflet'
import type { HobbyGroup, Profile } from '../../api/communityApi'
import { meetingDate } from '../../utils/groups'
import HobbyIcon from '../shared/HobbyIcon'
import IconText from '../shared/IconText'
import GroupCover from './GroupCover'
import MinimalMapLayer from './MinimalMapLayer'
import 'leaflet/dist/leaflet.css'

const markerShadow = '0 2px 8px #263c3340'

const SavedLocationMarker = ({ current }: { current: Profile }) => {
    const [marker] = useState(() => {
        const element = document.createElement('span')
        return {
            element,
            icon: divIcon({
                html: element,
                className: '',
                iconSize: [34, 34],
                iconAnchor: [17, 17],
            }),
        }
    })
    return (
        <Marker
            position={[current.latitude, current.longitude]}
            icon={marker.icon}
            title="Your saved location"
            alt="Your saved location"
            zIndexOffset={1000}
        >
            {createPortal(
                <ThemeIcon
                    size={34}
                    radius="xl"
                    color="#397bbf"
                    style={{ border: '2px solid #fff', boxShadow: markerShadow }}
                >
                    <MapPin size={20} aria-hidden="true" />
                </ThemeIcon>,
                marker.element,
            )}
            <Tooltip>Your saved location</Tooltip>
        </Marker>
    )
}

const GroupMapMarker = ({ group, active }: { group: HobbyGroup; active: boolean }) => {
    const [content] = useState(() => {
        const element = document.createElement('span')
        return {
            element,
            icon: divIcon({
                html: element,
                className: '',
                iconSize: [36, 36],
                iconAnchor: [18, 18],
                popupAnchor: [0, -20],
            }),
        }
    })
    return (
        <Marker
            position={[group.latitude, group.longitude]}
            icon={content.icon}
            keyboard={false}
            zIndexOffset={active ? 500 : 0}
        >
            {createPortal(
                <ThemeIcon
                    size={36}
                    radius="md"
                    variant={active ? 'filled' : 'white'}
                    color="#28765b"
                    role="img"
                    aria-label={`${group.hobby}: ${group.name}`}
                    style={{
                        border: '2px solid #fff',
                        boxShadow: active ? `0 0 0 4px #28765b30, ${markerShadow}` : markerShadow,
                    }}
                >
                    <HobbyIcon hobby={group.hobby} size={19} />
                </ThemeIcon>,
                content.element,
            )}
        </Marker>
    )
}

const GroupMapPreview = ({ group }: { group: HobbyGroup }) => {
    const popup = useRef<LeafletPopup>(null)
    const map = useMap()
    useEffect(() => {
        const element = popup.current?.getElement()
        if (!element) return
        const wrapper = element.querySelector<HTMLElement>('.leaflet-popup-content-wrapper')
        const content = element.querySelector<HTMLElement>('.leaflet-popup-content')
        if (wrapper)
            Object.assign(wrapper.style, { padding: '0', overflow: 'hidden', borderRadius: '8px' })
        if (content) content.style.margin = '0'
        const fit = () => {
            const size = map.getSize()
            const horizontalPadding = Math.min(element.offsetWidth / 2 + 16, size.x / 2 - 1)
            const popupMargin = Number.parseFloat(getComputedStyle(element).marginBottom)
            const topPadding = Math.min(element.offsetHeight + popupMargin + 36, size.y - 24)
            map.stop()
            map.panInside([group.latitude, group.longitude], {
                paddingTopLeft: [horizontalPadding, topPadding],
                paddingBottomRight: [horizontalPadding, 16],
                animate: false,
            })
        }
        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(element)
        observer.observe(map.getContainer())
        return () => observer.disconnect()
    }, [map, group.latitude, group.longitude])
    const nextMeeting = group.timeOptions[0]
    return (
        <Popup
            ref={popup}
            position={[group.latitude, group.longitude]}
            offset={[0, -20]}
            closeButton={false}
            minWidth={250}
            maxWidth={270}
            maxHeight={270}
            autoPan={false}
        >
            <Box role="tooltip" aria-label={group.name} style={{ overflowWrap: 'anywhere' }}>
                <GroupCover hobby={group.hobby} name={group.name} h={82} />
                <Stack gap={6} px={14} pt={12} pb={14}>
                    <Group justify="space-between" gap={10} fz={10} c="dimmed">
                        <Text inherit c="forest.6" fw={600}>
                            {group.hobby}
                        </Text>
                        <span>{group.distance} km away</span>
                    </Group>
                    <Title order={3} fz={15} lh={1.35}>
                        {group.name}
                    </Title>
                    <Text fz={11} c="dimmed" lineClamp={2}>
                        {group.description}
                    </Text>
                    <IconText icon={MapPin} fz={11} c="#526b5c">
                        {group.location}
                    </IconText>
                    <IconText icon={Users} fz={11} c="#526b5c">
                        {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                    </IconText>
                    <IconText icon={CalendarDays} fz={11} c="#526b5c">
                        {nextMeeting ? meetingDate(nextMeeting.startsAtUtc) : 'No upcoming times'}
                    </IconText>
                </Stack>
            </Box>
        </Popup>
    )
}

const MapBounds = ({ groups, current }: { groups: HobbyGroup[]; current: Profile }) => {
    const map = useMap()
    const bounds = JSON.stringify([
        [current.latitude, current.longitude],
        ...groups.map((group) => [group.latitude, group.longitude]),
    ])
    useEffect(() => {
        const fit = () => {
            map.invalidateSize({ pan: false })
            const horizontalPadding = map.getSize().x < 400 ? 40 : 60
            map.fitBounds(JSON.parse(bounds), {
                paddingTopLeft: [horizontalPadding, 55],
                paddingBottomRight: [horizontalPadding, 55],
                maxZoom: 16,
                animate: false,
            })
        }
        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(map.getContainer())
        return () => observer.disconnect()
    }, [map, bounds])
    return null
}

const GroupDiscoveryMap = ({
    groups,
    current,
    activeGroupId,
}: {
    groups: HobbyGroup[]
    current: Profile
    activeGroupId: number | null
}) => {
    const activeGroup = groups.find((group) => group.id === activeGroupId)
    return (
        <MapContainer
            style={{
                width: '100%',
                height: '100%',
                background: '#e3ebe3',
                zIndex: 0,
                borderRadius: 6,
                fontFamily: 'inherit',
            }}
            center={[current.latitude, current.longitude]}
            zoom={12}
            minZoom={1}
            scrollWheelZoom={false}
            fadeAnimation={false}
        >
            <MinimalMapLayer />
            <MapBounds groups={groups} current={current} />
            <SavedLocationMarker current={current} />
            {groups.map((group) => (
                <GroupMapMarker key={group.id} group={group} active={activeGroupId === group.id} />
            ))}
            {activeGroup && <GroupMapPreview key={activeGroup.id} group={activeGroup} />}
        </MapContainer>
    )
}

export default GroupDiscoveryMap

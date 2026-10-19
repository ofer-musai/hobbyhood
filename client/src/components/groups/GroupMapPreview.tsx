import { useEffect, useRef } from 'react'

import { Box, Group, Stack, Text, Title } from '@mantine/core'

import { CalendarDays, MapPin, Users } from 'lucide-react'

import { type Popup as LeafletPopup } from 'leaflet'

import { Popup, useMap } from 'react-leaflet'

import type { HobbyGroup } from '../../api/communityApi'

import { meetingDate } from '../../utils/groups'

import IconText from '../shared/IconText'

import GroupCover from './GroupCover'

type GroupMapPreviewProps = { group: HobbyGroup }

export const GroupMapPreview = ({ group }: GroupMapPreviewProps) => {
    const popup = useRef<LeafletPopup>(null)
    const map = useMap()
    useEffect(() => {
        const element = popup.current?.getElement()
        if (!element) return
        const wrapper = element.querySelector<HTMLElement>('.leaflet-popup-content-wrapper')
        const content = element.querySelector<HTMLElement>('.leaflet-popup-content')
        if (wrapper) Object.assign(wrapper.style, { padding: '0', overflow: 'hidden', borderRadius: '8px' })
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

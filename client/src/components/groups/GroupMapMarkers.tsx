import { useState } from 'react'

import { createPortal } from 'react-dom'

import { ThemeIcon } from '@mantine/core'

import { MapPin } from 'lucide-react'

import { divIcon } from 'leaflet'

import { Marker, Tooltip } from 'react-leaflet'

import type { HobbyGroup, Profile } from '../../api/communityApi'

import HobbyIcon from '../shared/HobbyIcon'

const markerShadow = '0 2px 8px #263c3340'

type SavedLocationMarkerProps = { current: Profile }

export const SavedLocationMarker = ({ current }: SavedLocationMarkerProps) => {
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

type GroupMapMarkerProps = { group: HobbyGroup; active: boolean }

export const GroupMapMarker = ({ group, active }: GroupMapMarkerProps) => {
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

import { useEffect } from 'react'

import { MapContainer, useMap } from 'react-leaflet'

import type { HobbyGroup, Profile } from '../../api/communityApi'

import MinimalMapLayer from './MinimalMapLayer'

import 'leaflet/dist/leaflet.css'

import { GroupMapMarker, SavedLocationMarker } from './GroupMapMarkers'

import { GroupMapPreview } from './GroupMapPreview'

type MapBoundsProps = { groups: HobbyGroup[]; current: Profile }

const MapBounds = ({ groups, current }: MapBoundsProps) => {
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

type GroupDiscoveryMapProps = {
    groups: HobbyGroup[]
    current: Profile
    activeGroupId: number | null
}

const GroupDiscoveryMap = ({ groups, current, activeGroupId }: GroupDiscoveryMapProps) => {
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

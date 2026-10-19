import { CircleMarker, MapContainer, Tooltip } from 'react-leaflet'
import type { HobbyGroup } from '../../api/communityApi'
import { line } from '../../app/theme'
import MinimalMapLayer from './MinimalMapLayer'
import 'leaflet/dist/leaflet.css'

type GroupVenueMapProps = { group: HobbyGroup }

const GroupVenueMap = ({ group }: GroupVenueMapProps) => {
    return (
        <MapContainer
            key={`${group.latitude}:${group.longitude}`}
            style={{
                height: 200,
                width: '100%',
                border: `1px solid ${line}`,
                borderRadius: 4,
                zIndex: 0,
                background: '#edf0ef',
                fontFamily: 'inherit',
            }}
            center={[group.latitude, group.longitude]}
            zoom={16}
            minZoom={1}
            zoomControl={false}
            scrollWheelZoom={false}
        >
            <MinimalMapLayer />
            <CircleMarker
                center={[group.latitude, group.longitude]}
                radius={6}
                pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#28684c', fillOpacity: 1 }}
            >
                <Tooltip>{group.location}</Tooltip>
            </CircleMarker>
        </MapContainer>
    )
}

export default GroupVenueMap

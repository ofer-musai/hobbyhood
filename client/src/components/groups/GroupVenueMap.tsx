import { CircleMarker, MapContainer, Tooltip } from 'react-leaflet'
import type { HobbyGroup } from '../../api/communityApi'
import MinimalMapLayer from './MinimalMapLayer'
import 'leaflet/dist/leaflet.css'

export default function GroupVenueMap({ group }: { group: HobbyGroup }) {
  return <MapContainer key={`${group.latitude}:${group.longitude}`} className="venue-map" center={[group.latitude, group.longitude]} zoom={16} minZoom={1} zoomControl={false} scrollWheelZoom={false}>
    <MinimalMapLayer />
    <CircleMarker center={[group.latitude, group.longitude]} radius={6} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#28684c', fillOpacity: 1 }}><Tooltip>{group.location}</Tooltip></CircleMarker>
  </MapContainer>
}
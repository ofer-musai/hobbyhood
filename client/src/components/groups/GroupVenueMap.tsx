import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import type { HobbyGroup } from '../../api/communityApi'
import 'leaflet/dist/leaflet.css'

export default function GroupVenueMap({ group }: { group: HobbyGroup }) {
  return <MapContainer key={`${group.latitude}:${group.longitude}`} className="venue-map" center={[group.latitude, group.longitude]} zoom={14} scrollWheelZoom={false}>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <CircleMarker center={[group.latitude, group.longitude]} radius={9} pathOptions={{ color: '#28684c', fillColor: '#4b916d', fillOpacity: 0.9 }}><Tooltip>{group.location}</Tooltip></CircleMarker>
  </MapContainer>
}
import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, Tooltip, CircleMarker, useMap } from 'react-leaflet'
import { divIcon, latLngBounds } from 'leaflet'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import type { Person, Profile } from '../communityApi'
import 'leaflet/dist/leaflet.css'

interface Props {
  people: Person[]
  current: Profile
  selectedId: number | null
  onSelect: (id: number) => void
}

function personIcon(profile: Profile, index: number, selected: boolean) {
  const marker = document.createElement('div')
  marker.className = `person-marker ${selected ? 'selected' : ''}`
  const initial = document.createElement('span')
  initial.className = 'marker-initial'
  initial.textContent = profile.name.charAt(0)
  marker.append(initial)
  if (profile.avatar) {
    const image = document.createElement('img')
    image.src = profile.avatar
    image.alt = ''
    image.addEventListener('error', () => image.remove(), { once: true })
    marker.append(image)
  }
  const number = document.createElement('span')
  number.className = 'marker-number'
  number.textContent = String(index + 1)
  marker.append(number)
  return divIcon({ className: 'person-marker-wrapper', html: marker, iconSize: [49, 54], iconAnchor: [24, 54], tooltipAnchor: [0, -50] })
}

function MapControls({ people, current, selectedId }: Omit<Props, 'onSelect'>) {
  const map = useMap()
  const coordinates = people.map(person => `${person.profile.latitude},${person.profile.longitude}`).join(';')
  const fit = () => {
    const points: [number, number][] = [[current.latitude, current.longitude], ...people.map(person => [person.profile.latitude, person.profile.longitude] as [number, number])]
    map.fitBounds(latLngBounds(points), { padding: [65, 65], maxZoom: 14, animate: true })
  }

  useEffect(() => {
    const points: [number, number][] = [[current.latitude, current.longitude], ...coordinates.split(';').filter(Boolean).map(point => point.split(',').map(Number) as [number, number])]
    const resize = () => {
      const container = map.getContainer()
      if (!container.clientWidth || !container.clientHeight) return
      map.invalidateSize()
      map.fitBounds(latLngBounds(points), { padding: [65, 65], maxZoom: 14 })
    }
    const observer = new ResizeObserver(resize)
    observer.observe(map.getContainer())
    resize()
    return () => observer.disconnect()
  }, [map, coordinates, current.latitude, current.longitude])

  useEffect(() => {
    const person = people.find(person => person.profile.id === selectedId)
    if (person) map.panTo([person.profile.latitude, person.profile.longitude], { animate: true })
  }, [map, people, selectedId])

  return <div className="map-controls">
    <button title="Zoom in" aria-label="Zoom in" onClick={() => map.zoomIn()}><Plus size={19} /></button>
    <button title="Zoom out" aria-label="Zoom out" onClick={() => map.zoomOut()}><Minus size={19} /></button>
    <button title="Show all people" aria-label="Show all people" className="recenter" onClick={fit}><LocateFixed size={19} /></button>
  </div>
}

export default function PeopleMap({ people, current, selectedId, onSelect }: Props) {
  return <MapContainer center={[current.latitude, current.longitude]} zoom={14} zoomControl={false} className="people-map" scrollWheelZoom>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
    <CircleMarker center={[current.latitude, current.longitude]} radius={8} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#347cef', fillOpacity: 1 }}><Tooltip>Your location</Tooltip></CircleMarker>
    {people.map((person, index) => <Marker key={person.profile.id}
      position={[person.profile.latitude, person.profile.longitude]}
      title={person.profile.name}
      alt={person.profile.name}
      zIndexOffset={selectedId === person.profile.id ? 1000 : 0}
      icon={personIcon(person.profile, index, selectedId === person.profile.id)}
      eventHandlers={{ click: () => onSelect(person.profile.id), add: event => event.target.getElement()?.setAttribute('aria-label', person.profile.name) }}>
      <Tooltip direction="top">{person.profile.name} &middot; {person.distance} km</Tooltip>
    </Marker>)}
    <MapControls people={people} current={current} selectedId={selectedId} />
  </MapContainer>
}
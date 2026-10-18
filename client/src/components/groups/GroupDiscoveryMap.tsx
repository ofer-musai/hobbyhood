import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, MapPin, Users } from 'lucide-react'
import { divIcon, type Popup as LeafletPopup } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { HobbyGroup, Profile } from '../../api/communityApi'
import { meetingDate } from '../../utils/groups'
import HobbyIcon from '../shared/HobbyIcon'
import GroupCover from './GroupCover'
import 'leaflet/dist/leaflet.css'

function SavedLocationMarker({ current }: { current: Profile }) {
  const [marker] = useState(() => {
    const element = document.createElement('span')
    return { element, icon: divIcon({ html: element, className: 'saved-location-marker', iconSize: [34, 34], iconAnchor: [17, 17] }) }
  })
  return <Marker position={[current.latitude, current.longitude]} icon={marker.icon} title="Your saved location" alt="Your saved location" zIndexOffset={1000}>
    {createPortal(<MapPin size={20} aria-hidden="true" />, marker.element)}
    <Tooltip>Your saved location</Tooltip>
  </Marker>
}

function GroupMapMarker({ group, active }: { group: HobbyGroup; active: boolean }) {
  const [content] = useState(() => {
    const element = document.createElement('span')
    return { element, icon: divIcon({ html: element, className: 'group-hobby-marker', iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -20] }) }
  })
  return <Marker position={[group.latitude, group.longitude]} icon={content.icon} keyboard={false} zIndexOffset={active ? 500 : 0}>
    {createPortal(<span className={`group-hobby-icon${active ? ' is-active' : ''}`} role="img" aria-label={`${group.hobby}: ${group.name}`}><HobbyIcon hobby={group.hobby} size={19} /></span>, content.element)}
  </Marker>
}

function GroupMapPreview({ group }: { group: HobbyGroup }) {
  const popup = useRef<LeafletPopup>(null)
  const map = useMap()
  useEffect(() => {
    const element = popup.current?.getElement()
    if (!element) return
    const fit = () => {
      const size = map.getSize()
      const horizontalPadding = Math.min(element.offsetWidth / 2 + 16, size.x / 2 - 1)
      const popupMargin = Number.parseFloat(getComputedStyle(element).marginBottom)
      const topPadding = Math.min(element.offsetHeight + popupMargin + 36, size.y - 24)
      map.stop()
      map.panInside([group.latitude, group.longitude], { paddingTopLeft: [horizontalPadding, topPadding], paddingBottomRight: [horizontalPadding, 16], animate: false })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, group.latitude, group.longitude])
  const nextMeeting = group.timeOptions[0]
  return <Popup ref={popup} position={[group.latitude, group.longitude]} offset={[0, -20]} className="group-map-preview" closeButton={false} minWidth={250} maxWidth={270} maxHeight={270} autoPan={false}>
      <div className="group-map-preview-content" role="tooltip" aria-label={group.name}>
        <GroupCover hobby={group.hobby} name={group.name} />
        <div className="group-map-preview-body"><div className="group-map-preview-meta"><span>{group.hobby}</span><span>{group.distance} km away</span></div>
          <h3>{group.name}</h3><p className="group-map-preview-description">{group.description}</p>
          <div className="group-map-preview-detail"><MapPin size={14} /><span>{group.location}</span></div>
          <div className="group-map-preview-detail"><Users size={14} /><span>{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</span></div>
          <div className="group-map-preview-detail"><CalendarDays size={14} /><span>{nextMeeting ? meetingDate(nextMeeting.startsAtUtc) : 'No upcoming times'}</span></div>
        </div>
      </div>
    </Popup>
}

function MapBounds({ groups, current }: { groups: HobbyGroup[]; current: Profile }) {
  const map = useMap()
  const bounds = JSON.stringify([[current.latitude, current.longitude], ...groups.map(group => [group.latitude, group.longitude])])
  useEffect(() => {
    const fit = () => {
      map.invalidateSize({ pan: false })
      const horizontalPadding = map.getSize().x < 400 ? 65 : 100
      map.fitBounds(JSON.parse(bounds), { paddingTopLeft: [horizontalPadding, 85], paddingBottomRight: [horizontalPadding, 85], maxZoom: 14, animate: false })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, bounds])
  return null
}

export default function GroupDiscoveryMap({ groups, current, activeGroupId }: { groups: HobbyGroup[]; current: Profile; activeGroupId: number | null }) {
  const activeGroup = groups.find(group => group.id === activeGroupId)
  return <MapContainer className="discovery-map" center={[current.latitude, current.longitude]} zoom={12} scrollWheelZoom={false} fadeAnimation={false}>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <MapBounds groups={groups} current={current} />
    <SavedLocationMarker current={current} />
    {groups.map(group => <GroupMapMarker key={group.id} group={group} active={activeGroupId === group.id} />)}
    {activeGroup && <GroupMapPreview key={activeGroup.id} group={activeGroup} />}
  </MapContainer>
}
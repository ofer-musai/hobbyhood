import { CalendarDays, CircleCheck, Clock3, Crown, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HobbyGroup } from '../../api/communityApi'
import { meetingDate } from '../../utils/groups'
import GroupCover from './GroupCover'

export default function GroupCard({ group, active = false, onHoverChange, onFocusChange }: { group: HobbyGroup; active?: boolean; onHoverChange?: (hovered: boolean) => void; onFocusChange?: (focused: boolean) => void }) {
  const status = group.membershipStatus === 'owner' ? 'Your group' : group.membershipStatus === 'member' ? 'Member' : group.membershipStatus === 'pending' ? 'Request pending' : ''
  return <Link className={`group-card group-card-link${active ? ' map-active' : ''}`} to={`/groups/${group.id}`} aria-label={`Open ${group.name}${status ? `, ${status}` : ''}`} onMouseEnter={() => onHoverChange?.(true)} onMouseLeave={() => onHoverChange?.(false)} onFocus={() => onFocusChange?.(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false) }}>
    <div className="group-cover-link"><GroupCover hobby={group.hobby} name={group.name} /></div>
    <div className="group-card-body"><div className="group-card-meta"><span className="group-card-hobby">{group.hobby}</span><span><Users size={13} />{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</span><span>{group.distance} km away</span></div>
      <h2 className="group-card-title"><span>{group.name}</span>{status && <span className={`group-membership-indicator status-${group.membershipStatus}`} title={status}>{group.membershipStatus === 'owner' ? <Crown size={16} aria-hidden="true" /> : group.membershipStatus === 'pending' ? <Clock3 size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}<span className="sr-only">{status}</span></span>}</h2><p>{group.description || 'A new group in the neighborhood.'}</p>
      <div className="group-card-location"><MapPin size={14} /><span>{group.location}</span></div>
      <div className="group-card-time"><CalendarDays size={14} /><span>{group.timeOptions[0] ? meetingDate(group.timeOptions[0].startsAtUtc) : 'No upcoming times'}</span></div>
    </div>
  </Link>
}
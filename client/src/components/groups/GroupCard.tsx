import { ArrowUpRight, CalendarDays, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HobbyGroup } from '../../api/communityApi'
import { meetingDate } from '../../utils/groups'
import GroupCover from './GroupCover'

export default function GroupCard({ group, active = false, onHoverChange, onFocusChange }: { group: HobbyGroup; active?: boolean; onHoverChange?: (hovered: boolean) => void; onFocusChange?: (focused: boolean) => void }) {
  const status = group.membershipStatus === 'owner' ? 'Your group' : group.membershipStatus === 'member' ? 'Member' : group.membershipStatus === 'pending' ? 'Request pending' : ''
  return <article className={`group-card${active ? ' map-active' : ''}`} onMouseEnter={() => onHoverChange?.(true)} onMouseLeave={() => onHoverChange?.(false)} onFocus={() => onFocusChange?.(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false) }}>
    <Link className="group-cover-link" to={`/groups/${group.id}`} aria-label={`Open ${group.name}`}><GroupCover hobby={group.hobby} name={group.name} /></Link>
    <div className="group-card-body"><div className="group-card-meta"><span><Users size={13} />{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</span><span>{group.distance} km away</span></div>
      <h2><Link to={`/groups/${group.id}`}>{group.name}</Link></h2><p>{group.description || 'A new group in the neighborhood.'}</p>
      <div className="group-card-location"><MapPin size={14} /><span>{group.location}</span></div>
      <div className="group-card-time"><CalendarDays size={14} /><span>{group.timeOptions[0] ? meetingDate(group.timeOptions[0].startsAtUtc) : 'No upcoming times'}</span></div>
      <div className="group-card-footer"><span className={`membership-badge status-${group.membershipStatus}`}>{status || group.hobby}</span><Link className="text-button" to={`/groups/${group.id}`}>View group<ArrowUpRight size={15} /></Link></div>
    </div>
  </article>
}
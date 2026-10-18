import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, Check, ExternalLink, LoaderCircle, LockKeyhole, MapPin, MessageCircle, PanelRightClose, PanelRightOpen, Pencil, Trash2, Users, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { communityApi, type Profile } from '../api/communityApi'
import useGroupDetail from '../hooks/useGroupDetail'
import { meetingDate } from '../utils/groups'
import GroupCover from '../components/groups/GroupCover'
import GroupEditor from '../components/groups/GroupEditor'
import GroupMeetups from '../components/groups/GroupMeetups'
import GroupMembers from '../components/groups/GroupMembers'
import GroupChat from '../components/groups/GroupChat'
import ConfirmDialog from '../components/shared/ConfirmDialog'

const GroupVenueMap = lazy(() => import('../components/groups/GroupVenueMap'))

export default function GroupPage({ current, hobbies, onSessionChange }: { current: Profile; hobbies: string[]; onSessionChange: (profile: Profile | null) => void }) {
  const { id } = useParams()
  return <GroupDetailPage key={id} id={Number(id)} current={current} hobbies={hobbies} onSessionChange={onSessionChange} />
}

function GroupDetailPage({ id, current, hobbies, onSessionChange }: { id: number; current: Profile; hobbies: string[]; onSessionChange: (profile: Profile | null) => void }) {
  const navigate = useNavigate()
  const data = useGroupDetail(id, onSessionChange)
  const [editing, setEditing] = useState(false)
  const [panelCollapsed, setPanelCollapsed] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const panelTarget = useRef<'chat' | 'members' | 'location' | undefined>(undefined)
  const expandPanel = (section?: 'chat' | 'members' | 'location') => {
    panelTarget.current = section
    setPanelCollapsed(false)
  }
  useLayoutEffect(() => {
    const section = panelTarget.current
    const selector = panelCollapsed ? '.group-panel-rail button' : section ? `[data-panel-section="${section}"]` : '.group-panel-toggle'
    const target = panelRef.current?.querySelector<HTMLElement>(selector)
    target?.focus({ preventScroll: true })
    if (!panelCollapsed && section) target?.scrollIntoView({ block: 'nearest' })
  }, [panelCollapsed])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState<{ title: string; message: string; path: string; leave?: boolean } | null>(null)
  const act = async (path: string, method = 'POST', body?: unknown) => {
    if (busy) return false
    setBusy(true)
    setError('')
    try { await communityApi(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }); data.reload(); return true }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to update this group.'); return false }
    finally { setBusy(false) }
  }
  if (data.error && !data.detail) return <div className="empty-state" role="alert"><h1>Group unavailable</h1><p>{data.error}</p><Link className="button secondary" to="/groups">Back to groups</Link></div>
  if (!data.detail) return <div className="initial-loading"><LoaderCircle size={26} className="spin" /></div>
  const { group } = data.detail
  const owner = group.membershipStatus === 'owner'
  const member = owner || group.membershipStatus === 'member'
  return <div className="group-detail-page"><div className={`group-detail-layout${panelCollapsed ? ' is-panel-collapsed' : ''}`}><div className="group-main">
    <div className="group-detail-toolbar"><Link className="text-button" to="/groups"><ArrowLeft size={16} />All groups</Link><div>{owner && <><button className="icon-button" title="Edit group" aria-label="Edit group" onClick={() => setEditing(true)}><Pencil size={18} /></button><button className="icon-button" title="Delete group" aria-label="Delete group" onClick={() => setConfirmation({ title: 'Delete this group?', message: 'Members, meeting proposals, RSVPs, and chat messages will be permanently removed.', path: `groups/${id}`, leave: true })}><Trash2 size={18} /></button></>}</div></div>
    <section className="group-detail-heading"><GroupCover hobby={group.hobby} name={group.name} /><div><span className="eyebrow">{group.hobby.toUpperCase()} &middot; {group.distance} KM AWAY</span><h1>{group.name}</h1><div className="group-heading-meta"><span><Users size={15} />{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</span><span><MapPin size={15} />{group.location}</span></div></div>
      <div className="group-heading-actions">{!owner && group.membershipStatus !== 'none' && <button className="button secondary group-leave-button" disabled={busy} onClick={() => setConfirmation({ title: group.membershipStatus === 'pending' ? 'Withdraw your request?' : 'Leave this group?', message: 'Your membership and RSVPs will be removed. You will need approval to join again.', path: `groups/${id}/members/${current.id}`, leave: true })}><X size={13} />{group.membershipStatus === 'pending' ? 'Withdraw request' : 'Leave group'}</button>}
        {group.membershipStatus === 'none' ? <button className="button primary" disabled={busy} onClick={() => void act(`groups/${id}/join`)}><Users size={17} />Request to join</button> : <span className={`membership-badge status-${group.membershipStatus}`}><Check size={14} />{owner ? 'Group owner' : member ? 'Member' : 'Awaiting owner approval'}</span>}
      </div>
    </section>
    {(error || data.error) && <p className="form-error" role="alert">{error || data.error}</p>}
    <p className="group-description">{group.description}</p>
      {!member ? <section className="public-meetings"><div className="join-notice"><LockKeyhole size={18} /><p>{group.membershipStatus === 'pending' ? 'Your request is with the owner.' : 'Join this group to take part.'}</p></div><h2>Candidate meeting times</h2>{group.timeOptions.length ? group.timeOptions.map(time => <div className="public-time" key={time.id}><CalendarDays size={17} /><span>{meetingDate(time.startsAtUtc)} &middot; {time.durationMinutes} min</span><span className={`meeting-status ${time.status}`}>{time.status === 'confirmed' ? 'Confirmed' : 'Suggested'}</span></div>) : <p className="muted">No upcoming times.</p>}</section>
        : <GroupMeetups group={group} meetings={data.meetups} current={current} onChanged={data.reload} />}
    </div><aside className="group-sidebar" ref={panelRef} aria-label="Group information">
      {panelCollapsed ? <nav className="group-panel-rail" aria-label="Group panel sections">
        <button className="icon-button" aria-label="Expand group panel" title="Expand group panel" aria-expanded={false} aria-controls={`group-panel-${id}`} onClick={() => expandPanel()}><PanelRightOpen size={20} /></button>
        {member && <><button className="icon-button" aria-label="Open group chat" title="Group chat" aria-controls={`group-panel-${id}`} onClick={() => expandPanel('chat')}><MessageCircle size={20} /></button><button className="icon-button" aria-label="Open members" title="Members" aria-controls={`group-panel-${id}`} onClick={() => expandPanel('members')}><Users size={20} /></button></>}
        <button className="icon-button" aria-label="Open meeting location" title="Meeting location" aria-controls={`group-panel-${id}`} onClick={() => expandPanel('location')}><MapPin size={20} /></button>
      </nav> : <button className="icon-button group-panel-toggle" aria-label="Collapse group panel" title="Collapse group panel" aria-expanded={true} aria-controls={`group-panel-${id}`} onClick={() => setPanelCollapsed(true)}><PanelRightClose size={20} /></button>}
      <div className="group-panel-content" id={`group-panel-${id}`}>
      {member && <><section className="group-chat-panel" aria-label="Group chat panel"><h2 data-panel-section="chat" tabIndex={-1}><MessageCircle size={18} />Group chat</h2><GroupChat key={id} group={group} current={current} /></section>
        <GroupMembers detail={data.detail} busy={busy} onDecision={(memberId, action) => void act(`groups/${id}/members/${memberId}/respond`, 'POST', { action })} onRemove={(memberId, name) => setConfirmation({ title: `Remove ${name}?`, message: 'They will lose access to this group and will need approval to return.', path: `groups/${id}/members/${memberId}` })} /></>}
      <section className="group-info"><h2 data-panel-section="location" tabIndex={-1}><MapPin size={18} />Meeting location</h2><p><MapPin size={16} />{group.location}</p><Suspense fallback={<div className="venue-map map-loading"><LoaderCircle className="spin" size={22} /></div>}><GroupVenueMap group={group} /></Suspense><a className="text-button" href={`https://www.openstreetmap.org/?mlat=${group.latitude}&mlon=${group.longitude}#map=16/${group.latitude}/${group.longitude}`} target="_blank" rel="noopener noreferrer">Open map<ExternalLink size={13} /></a></section>
    </div></aside></div>
    {editing && <GroupEditor current={current} hobbies={hobbies} existing={group} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); data.reload() }} />}
    {confirmation && <ConfirmDialog title={confirmation.title} message={confirmation.message} busy={busy} onClose={() => setConfirmation(null)} onConfirm={() => { const pending = confirmation; void act(pending.path, 'DELETE').then(ok => { if (ok) { setConfirmation(null); if (pending.leave) navigate('/my-groups') } else setConfirmation(null) }) }} />}
  </div>
}
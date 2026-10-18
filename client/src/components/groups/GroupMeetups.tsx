import { useState, type FormEvent } from 'react'
import { CalendarDays, Check, Clock, ExternalLink, LoaderCircle, Plus, Users, X } from 'lucide-react'
import { communityApi, type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'
import { meetingDate, newTimeDraft, serializeTime } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import ConfirmDialog from '../shared/ConfirmDialog'
import TimeFields from './TimeFields'

function calendarLink(group: HobbyGroup, meeting: GroupMeetup) {
  const format = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const start = new Date(meeting.startsAtUtc)
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: group.name, location: group.location, details: meeting.notes, dates: `${format(start)}/${format(new Date(start.getTime() + meeting.durationMinutes * 60000))}` })}`
}

export default function GroupMeetups({ group, meetings, current, onChanged }: { group: HobbyGroup; meetings: GroupMeetup[]; current: Profile; onChanged: () => void }) {
  const [editor, setEditor] = useState(false)
  const [draft, setDraft] = useState(newTimeDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cancel, setCancel] = useState<GroupMeetup | null>(null)
  const upcoming = (meeting: GroupMeetup) => meeting.status !== 'cancelled' && (meeting.status === 'confirmed' ? new Date(meeting.startsAtUtc).getTime() + meeting.durationMinutes * 60000 > Date.now() : new Date(meeting.startsAtUtc).getTime() > Date.now())
  const visible = meetings.filter(upcoming).sort((first, second) => new Date(first.startsAtUtc).getTime() - new Date(second.startsAtUtc).getTime())
  const proposed = visible.filter(meeting => meeting.status === 'proposed')
  const confirmed = visible.filter(meeting => meeting.status === 'confirmed')
  const highestAvailability = Math.max(0, ...proposed.map(meeting => meeting.goingCount))
  const uniqueLeader = highestAvailability > 0 && proposed.filter(meeting => meeting.goingCount === highestAvailability).length === 1
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const act = async (path: string, method: string, body: unknown) => {
    if (busy) return
    setBusy(true)
    setError('')
    try { await communityApi(path, { method, body: JSON.stringify(body) }); setCancel(null); onChanged() }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to update this meeting.'); onChanged() }
    finally { setBusy(false) }
  }
  const propose = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await communityApi(`groups/${group.id}/meetups`, { method: 'POST', body: JSON.stringify(serializeTime(draft)) })
      setEditor(false)
      onChanged()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to propose this time.') }
    finally { setBusy(false) }
  }
  const renderMeeting = (meeting: GroupMeetup) => {
    const start = new Date(meeting.startsAtUtc)
    const end = new Date(start.getTime() + meeting.durationMinutes * 60000)
    const future = start.getTime() > Date.now()
    const owner = group.membershipStatus === 'owner'
    const isConfirmed = meeting.status === 'confirmed'
    const leading = !isConfirmed && uniqueLeader && meeting.goingCount === highestAvailability
    const timeFormat = { hour: 'numeric', minute: '2-digit' } as const
    return <article className={`meeting-option${meeting.isGoing ? ' is-selected' : ''}${isConfirmed ? ' is-confirmed' : ''}`} key={meeting.id} aria-labelledby={`meeting-${meeting.id}-title`}>
      <div className="meeting-option-header">
        <div className="meeting-date-tile" aria-hidden="true"><span>{start.toLocaleDateString(undefined, { month: 'short' })}</span><strong>{start.getDate()}</strong></div>
        <div className="meeting-option-title"><h3 id={`meeting-${meeting.id}-title`}>{start.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</h3><p className="meeting-time-range"><time dateTime={meeting.startsAtUtc}>{start.toLocaleTimeString(undefined, timeFormat)}</time><span> - </span><time dateTime={end.toISOString()}>{end.toDateString() === start.toDateString() ? end.toLocaleTimeString(undefined, timeFormat) : end.toLocaleString(undefined, { weekday: 'short', ...timeFormat })}</time></p><span className="meeting-duration"><Clock size={13} />{meeting.durationMinutes} min</span></div>
        <div className="meeting-option-status">{isConfirmed ? <span className="meeting-status confirmed"><Check size={13} />{future ? 'Confirmed' : 'In progress'}</span> : leading && <span className="meeting-leading"><Users size={13} />Most availability</span>}
          {future && (owner || (meeting.proposedBy.id === current.id && !isConfirmed)) && <button className="icon-button" title="Cancel meeting" aria-label={`Cancel meeting ${meeting.id}`} disabled={busy} onClick={() => setCancel(meeting)}><X size={16} /></button>}
        </div>
      </div>
      {meeting.notes && <p className="meeting-option-note">{meeting.notes}</p>}
      <div className="meeting-availability"><div><span><Users size={14} /><strong>{meeting.goingCount}</strong> / {group.memberCount} {isConfirmed ? 'going' : 'available'}</span><span>{meeting.goingCount === group.memberCount && group.memberCount > 0 ? 'Everyone' : `${Math.round(meeting.goingCount / Math.max(1, group.memberCount) * 100)}%`}</span></div><progress aria-label={`${meeting.goingCount} of ${group.memberCount} members ${isConfirmed ? 'going' : 'available'}`} value={meeting.goingCount} max={Math.max(1, group.memberCount)} /></div>
      <div className="meeting-option-footer">{future && <label className={`meeting-availability-choice${meeting.isGoing ? ' is-checked' : ''}`}><input type="checkbox" checked={meeting.isGoing} disabled={busy} aria-label={`${isConfirmed ? 'Attend' : 'Available for'} ${meetingDate(meeting.startsAtUtc)}`} onChange={event => void act(`groups/${group.id}/meetups/${meeting.id}/rsvp`, 'PUT', { going: event.target.checked })} />{isConfirmed ? "I'm going" : 'Works for me'}</label>}
        {future && owner && !isConfirmed && <button className="button primary" disabled={busy} onClick={() => void act(`groups/${group.id}/meetups/${meeting.id}/respond`, 'POST', { action: 'confirm', revision: meeting.revision })}><Check size={15} />Confirm this time</button>}
        {isConfirmed && <a className="text-button" href={calendarLink(group, meeting)} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Add to calendar</a>}
      </div>
      <p className="meeting-option-proposer">Suggested by {meeting.proposedBy.name}</p>
    </article>
  }
  return <section aria-label="Group meetings" className="group-meetings">
    <div className="meeting-planner-heading"><div><h2>Find a time to meet</h2><span><Clock size={13} />{timeZone.replace(/_/g, ' ')}</span></div><button className="button primary" onClick={() => { setDraft(newTimeDraft()); setError(''); setEditor(true) }}><Plus size={16} />Suggest a time</button></div>
    {error && !editor && <p className="form-error" role="alert">{error}</p>}
    {!!confirmed.length && <section className="meeting-planner-section" aria-label="Confirmed meetups"><div className="meeting-planner-subheading"><h3>Confirmed meetups</h3><span>{confirmed.length}</span></div><div className="meeting-options">{confirmed.map(renderMeeting)}</div></section>}
    <section className="meeting-planner-section" aria-label="Proposed times"><div className="meeting-planner-subheading"><h3>Proposed times <span>{proposed.length}</span></h3>{!!proposed.length && <span>Your availability: {proposed.filter(meeting => meeting.isGoing).length} of {proposed.length}</span>}</div>
      {!proposed.length ? <div className="empty-state"><CalendarDays size={30} /><h3>No proposed times yet.</h3></div> : <div className="meeting-options">{proposed.map(renderMeeting)}</div>}
    </section>
    {editor && <Dialog title="Suggest a meeting time" onClose={() => setEditor(false)} busy={busy}><form className="group-form" onSubmit={event => void propose(event)}><TimeFields value={draft} onChange={setDraft} />{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setEditor(false)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={15} /> : <Plus size={15} />}Send proposal</button></div></form></Dialog>}
    {cancel && <ConfirmDialog title="Cancel this meeting?" message="This time will be cancelled for the whole group." busy={busy} onClose={() => setCancel(null)} onConfirm={() => void act(`groups/${group.id}/meetups/${cancel.id}/respond`, 'POST', { action: 'cancel', revision: cancel.revision })} />}
  </section>
}
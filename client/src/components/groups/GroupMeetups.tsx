import { useState, type FormEvent } from 'react'
import { Check, Clock, ExternalLink, LoaderCircle, Plus, Repeat2, Users, X } from 'lucide-react'
import { communityApi, type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'
import { newTimeDraft, serializeTime, weekdays } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import ConfirmDialog from '../shared/ConfirmDialog'
import TimeFields from './TimeFields'

function calendarLink(group: HobbyGroup, meeting: GroupMeetup) {
  const zone = meeting.timeZoneId ?? 'UTC'
  const format = (date: Date) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(part => [part.type, part.value]))
    return `${parts.year}${parts.month}${parts.day}T${parts.hour}${parts.minute}${parts.second}`
  }
  const start = new Date(meeting.startsAtUtc)
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: group.name, location: group.location, details: meeting.notes, dates: `${format(start)}/${format(new Date(start.getTime() + meeting.durationMinutes * 60000))}`, ctz: zone, recur: 'RRULE:FREQ=WEEKLY' })}`
}

function slotDay(meeting: GroupMeetup) {
  return weekdays.indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: meeting.timeZoneId ?? 'UTC' }).format(new Date(meeting.startsAtUtc)))
}

export default function GroupMeetups({ group, meetings, current, onChanged }: { group: HobbyGroup; meetings: GroupMeetup[]; current: Profile; onChanged: () => void }) {
  const [editor, setEditor] = useState(false)
  const [draft, setDraft] = useState(newTimeDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cancel, setCancel] = useState<GroupMeetup | null>(null)
  const slotTime = (meeting: GroupMeetup) => new Intl.DateTimeFormat('en-GB', { timeZone: meeting.timeZoneId ?? 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(meeting.startsAtUtc))
  const visible = meetings.filter(meeting => meeting.status !== 'cancelled').sort((first, second) => slotDay(first) - slotDay(second) || slotTime(first).localeCompare(slotTime(second)))
  const proposed = visible.filter(meeting => meeting.status === 'proposed')
  const confirmed = visible.filter(meeting => meeting.status === 'confirmed')
  const highestAvailability = Math.max(0, ...proposed.map(meeting => meeting.goingCount))
  const uniqueLeader = highestAvailability > 0 && proposed.filter(meeting => meeting.goingCount === highestAvailability).length === 1
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const suggestTime = (day?: number) => {
    const next = newTimeDraft()
    if (day !== undefined) next.dayOfWeek = day
    setDraft(next)
    setError('')
    setEditor(true)
  }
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
    const owner = group.membershipStatus === 'owner'
    const isConfirmed = meeting.status === 'confirmed'
    const leading = !isConfirmed && uniqueLeader && meeting.goingCount === highestAvailability
    const timeFormat = { hour: 'numeric', minute: '2-digit', timeZone: meeting.timeZoneId ?? 'UTC' } as const
    const dayLabel = weekdays[slotDay(meeting)]
    const slotLabel = `Every ${dayLabel} at ${start.toLocaleTimeString(undefined, timeFormat)}`
    return <article className={`meeting-option${meeting.isGoing ? ' is-selected' : ''}${isConfirmed ? ' is-confirmed' : ''}`} key={meeting.id} aria-labelledby={`meeting-${meeting.id}-title`}>
      <div className="meeting-option-header">
        <div className="meeting-date-tile" aria-hidden="true"><Repeat2 size={23} /></div>
        <div className="meeting-option-title"><h3 id={`meeting-${meeting.id}-title`}>Every {dayLabel}</h3><p className="meeting-time-range"><time>{start.toLocaleTimeString(undefined, timeFormat)}</time><span> - </span><time>{end.toLocaleTimeString(undefined, timeFormat)}</time></p><span className="meeting-duration"><Clock size={13} />{meeting.durationMinutes} min</span>{meeting.timeZoneId && meeting.timeZoneId !== timeZone && <span className="meeting-slot-zone">{meeting.timeZoneId.replace(/_/g, ' ')}</span>}</div>
        <div className="meeting-option-status">{isConfirmed ? <span className="meeting-status confirmed"><Check size={13} />Weekly</span> : leading && <span className="meeting-leading"><Users size={13} />Most availability</span>}
          {(owner || (meeting.proposedBy.id === current.id && !isConfirmed)) && <button className="icon-button" title="Remove weekly time" aria-label={`Remove weekly time ${meeting.id}`} disabled={busy} onClick={() => setCancel(meeting)}><X size={16} /></button>}
        </div>
      </div>
      {meeting.notes && <p className="meeting-option-note">{meeting.notes}</p>}
      <div className="meeting-availability"><div><span><Users size={14} /><strong>{meeting.goingCount}</strong> / {group.memberCount} {isConfirmed ? 'going' : 'available'}</span><span>{meeting.goingCount === group.memberCount && group.memberCount > 0 ? 'Everyone' : `${Math.round(meeting.goingCount / Math.max(1, group.memberCount) * 100)}%`}</span></div><progress aria-label={`${meeting.goingCount} of ${group.memberCount} members ${isConfirmed ? 'going' : 'available'}`} value={meeting.goingCount} max={Math.max(1, group.memberCount)} /></div>
      <div className="meeting-option-footer"><label className={`meeting-availability-choice${meeting.isGoing ? ' is-checked' : ''}`}><input type="checkbox" checked={meeting.isGoing} disabled={busy} aria-label={`Available ${slotLabel.toLowerCase()}`} onChange={event => void act(`groups/${group.id}/meetups/${meeting.id}/rsvp`, 'PUT', { going: event.target.checked })} />Works for me</label>
        {owner && !isConfirmed && <button className="button primary" disabled={busy} onClick={() => void act(`groups/${group.id}/meetups/${meeting.id}/respond`, 'POST', { action: 'confirm', revision: meeting.revision })}><Check size={15} />Confirm weekly time</button>}
        {isConfirmed && <a className="text-button" href={calendarLink(group, meeting)} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Add to calendar</a>}
      </div>
      <p className="meeting-option-proposer">Suggested by {meeting.proposedBy.name}</p>
    </article>
  }
  return <section aria-label="Group meetings" className="group-meetings">
    <div className="meeting-planner-heading"><div><h2>Find a weekly time</h2><span><Repeat2 size={13} />Every week &middot; {timeZone.replace(/_/g, ' ')}</span></div><button className="button primary" onClick={() => suggestTime()}><Plus size={16} />Suggest a time</button></div>
    {error && !editor && <p className="form-error" role="alert">{error}</p>}
    {!!confirmed.length && <section className="meeting-planner-section" aria-label="Confirmed weekly times"><div className="meeting-planner-subheading"><h3>Confirmed weekly times</h3><span>{confirmed.length}</span></div><div className="meeting-options">{confirmed.map(renderMeeting)}</div></section>}
    <section className="meeting-planner-section" aria-label="Proposed weekly times"><div className="meeting-planner-subheading"><h3>Proposed weekly times <span>{proposed.length}</span></h3>{!!proposed.length && <span>Your availability: {proposed.filter(meeting => meeting.isGoing).length} of {proposed.length}</span>}</div>
      <div className="meeting-week-scroll" role="region" aria-label="Weekly availability" tabIndex={0}><div className="meeting-week-grid">{weekdays.map((day, index) => {
        const dayMeetings = proposed.filter(meeting => slotDay(meeting) === index)
        return <section className="meeting-week-day" key={day} aria-label={day}><header className="meeting-week-day-heading"><strong>{day}</strong></header><div className="meeting-day-slots">{dayMeetings.map(renderMeeting)}{!dayMeetings.length && <span className="meeting-day-empty">No times</span>}</div><button className="meeting-add-slot" title={`Suggest a weekly time for ${day}`} aria-label={`Suggest a weekly time for ${day}`} onClick={() => suggestTime(index)}><Plus size={16} /></button></section>
      })}</div></div>
    </section>
    {editor && <Dialog title="Suggest a weekly time" onClose={() => setEditor(false)} busy={busy}><form className="group-form" onSubmit={event => void propose(event)}><TimeFields value={draft} onChange={setDraft} />{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setEditor(false)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={15} /> : <Plus size={15} />}Send proposal</button></div></form></Dialog>}
    {cancel && <ConfirmDialog title="Remove this weekly time?" message="This recurring time and its availability votes will be removed for the whole group." busy={busy} onClose={() => setCancel(null)} onConfirm={() => void act(`groups/${group.id}/meetups/${cancel.id}/respond`, 'POST', { action: 'cancel', revision: cancel.revision })} />}
  </section>
}
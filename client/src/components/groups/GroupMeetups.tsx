import { useState, type FormEvent } from 'react'
import { CalendarDays, Check, ExternalLink, LoaderCircle, Plus, Users, X } from 'lucide-react'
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
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming')
  const [editor, setEditor] = useState(false)
  const [draft, setDraft] = useState(newTimeDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cancel, setCancel] = useState<GroupMeetup | null>(null)
  const upcoming = (meeting: GroupMeetup) => meeting.status !== 'cancelled' && (meeting.status === 'confirmed' ? new Date(meeting.startsAtUtc).getTime() + meeting.durationMinutes * 60000 > Date.now() : new Date(meeting.startsAtUtc).getTime() > Date.now())
  const visible = meetings.filter(meeting => tab === 'upcoming' ? upcoming(meeting) : !upcoming(meeting))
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
      setTab('upcoming')
      onChanged()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to propose this time.') }
    finally { setBusy(false) }
  }
  return <section aria-label="Group meetings" className="group-meetings">
    <div className="section-toolbar"><div className="group-tabs" role="group" aria-label="Meeting views"><button className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>Upcoming</button><button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>History</button></div><button className="button primary" onClick={() => { setDraft(newTimeDraft()); setError(''); setEditor(true) }}><Plus size={15} />Suggest a time</button></div>
    {error && !editor && <p className="form-error" role="alert">{error}</p>}
    {!visible.length && <div className="empty-state"><CalendarDays size={30} /><h3>{tab === 'upcoming' ? 'No upcoming meetings.' : 'No past meetings.'}</h3></div>}
    <div className="group-meeting-list">{visible.map(meeting => {
      const future = new Date(meeting.startsAtUtc).getTime() > Date.now()
      const owner = group.membershipStatus === 'owner'
      return <article className="group-meeting" key={meeting.id}><div className="meeting-icon"><CalendarDays size={22} /></div><div className="meeting-body">
        <div className="meeting-title"><h3>{meetingDate(meeting.startsAtUtc)}</h3><span className={`meeting-status ${meeting.status}`}>{meeting.status === 'proposed' ? future ? 'Suggested' : 'Expired' : meeting.status === 'confirmed' ? upcoming(meeting) ? 'Confirmed' : 'Completed' : 'Cancelled'}</span></div>
        <p>{meeting.durationMinutes} min &middot; {Intl.DateTimeFormat().resolvedOptions().timeZone}</p><p className="meeting-proposer">Suggested by {meeting.proposedBy.name}</p>{meeting.notes && <p className="meeting-note">{meeting.notes}</p>}
        <div className="meeting-actions"><span><Users size={14} />{meeting.goingCount} going</span>{future && meeting.status !== 'cancelled' && <button className={`button ${meeting.isGoing ? 'secondary rsvp-active' : 'secondary'}`} disabled={busy} onClick={() => void act(`groups/${group.id}/meetups/${meeting.id}/rsvp`, 'PUT', { going: !meeting.isGoing })}><Check size={14} />{meeting.isGoing ? "I'm going" : "I'm in"}</button>}
          {future && owner && meeting.status === 'proposed' && <button className="button primary" disabled={busy} onClick={() => void act(`groups/${group.id}/meetups/${meeting.id}/respond`, 'POST', { action: 'confirm', revision: meeting.revision })}><Check size={14} />Confirm meeting</button>}
          {meeting.status === 'confirmed' && upcoming(meeting) && <a className="text-button" href={calendarLink(group, meeting)} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Google Calendar</a>}
          {future && meeting.status !== 'cancelled' && (owner || (meeting.proposedBy.id === current.id && meeting.status === 'proposed')) && <button className="icon-button" title="Cancel meeting" aria-label={`Cancel meeting ${meeting.id}`} disabled={busy} onClick={() => setCancel(meeting)}><X size={16} /></button>}
        </div>
      </div></article>
    })}</div>
    {editor && <Dialog title="Suggest a meeting time" onClose={() => setEditor(false)} busy={busy}><form className="group-form" onSubmit={event => void propose(event)}><TimeFields value={draft} onChange={setDraft} />{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setEditor(false)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={15} /> : <Plus size={15} />}Send proposal</button></div></form></Dialog>}
    {cancel && <ConfirmDialog title="Cancel this meeting?" message="This time will be cancelled for the whole group." busy={busy} onClose={() => setCancel(null)} onConfirm={() => void act(`groups/${group.id}/meetups/${cancel.id}/respond`, 'POST', { action: 'cancel', revision: cancel.revision })} />}
  </section>
}
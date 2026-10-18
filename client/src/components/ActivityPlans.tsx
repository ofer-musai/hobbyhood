import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { CalendarClock, CalendarDays, CalendarPlus, Check, Clock, ExternalLink, LoaderCircle, MapPin, RefreshCw, Send, X } from 'lucide-react'
import { communityApi, type Meetup, type Profile } from '../communityApi'

interface Props {
  current: Profile
  plans: Meetup[]
  planningWith: Profile | null
  onClose: () => void
  onChanged: () => void
}

function localInput(value: Date) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

function calendarLink(plan: Meetup) {
  const calendarDate = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const start = new Date(plan.startsAtUtc)
  const end = new Date(start.getTime() + plan.durationMinutes * 60000)
  const query = new URLSearchParams({ action: 'TEMPLATE', text: `${plan.hobby} with ${plan.partner.name}`, dates: `${calendarDate(start)}/${calendarDate(end)}`, location: plan.place, details: plan.notes })
  return `https://calendar.google.com/calendar/render?${query}`
}

function PlanEditor({ current, partner, existing, onClose, onSaved }: { current: Profile; partner: Profile; existing: Meetup | null; onClose: () => void; onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const sharedHobbies = current.hobbies.filter(hobby => partner.hobbies.includes(hobby))
  const [draft, setDraft] = useState(() => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(18, 0, 0, 0)
    return { hobby: existing?.hobby ?? sharedHobbies[0] ?? '', place: existing?.place ?? '', startsAt: localInput(existing ? new Date(existing.startsAtUtc) : tomorrow), durationMinutes: existing?.durationMinutes ?? 60, notes: existing?.notes ?? '' }
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  useEffect(() => { dialog.current?.showModal() }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const start = new Date(draft.startsAt)
    if (!Number.isFinite(start.getTime()) || localInput(start) !== draft.startsAt || start.getTime() <= Date.now()) {
      setError('Choose a valid future time in your time zone.')
      return
    }
    setSaving(true)
    try {
      await communityApi(existing ? `meetups/${existing.id}` : 'meetups', {
        method: existing ? 'PUT' : 'POST',
        body: JSON.stringify({ ...draft, startsAt: start.toISOString(), partnerId: partner.id, revision: existing?.revision }),
      })
      onSaved()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to send this proposal.') }
    finally { setSaving(false) }
  }

  return <dialog ref={dialog} className="dialog plan-dialog" aria-labelledby={titleId} onCancel={event => { if (saving) event.preventDefault(); else onClose() }} onClick={event => { if (event.target === event.currentTarget && !saving) onClose() }}>
    <div className="dialog-heading"><h2 id={titleId}>{existing ? 'Suggest another time' : 'Make a little time'}</h2><button className="icon-button" title="Close planner" aria-label="Close planner" disabled={saving} onClick={onClose}><X size={20} /></button></div>
    <div className="plan-partner"><span className="plan-partner-icon"><CalendarClock size={23} /></span><div><strong>{partner.name}</strong><span>{existing ? 'A new proposal for your activity' : 'A shared interest, an actual plan'}</span></div></div>
    <form className="plan-form" onSubmit={event => void submit(event)}>
      <label>Hobby<select required value={draft.hobby} onChange={event => setDraft({ ...draft, hobby: event.target.value })}><option value="" disabled>Choose a shared hobby</option>{sharedHobbies.map(hobby => <option key={hobby}>{hobby}</option>)}</select></label>
      {!sharedHobbies.length && <p className="form-error">You no longer have any hobbies in common.</p>}
      <label>Date and time<input required type="datetime-local" step={60} min={localInput(new Date())} value={draft.startsAt} onChange={event => setDraft({ ...draft, startsAt: event.target.value })} /></label>
      <span className="plan-timezone"><Clock size={12} /> {timeZone}</span>
      <label>Duration<select value={draft.durationMinutes} onChange={event => setDraft({ ...draft, durationMinutes: Number(event.target.value) })}>{[15, 30, 45, 60, 90, 120, 180, 240, 480].map(minutes => <option key={minutes} value={minutes}>{minutes < 60 ? `${minutes} minutes` : `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`}</option>)}</select></label>
      <label>Meeting place<input required maxLength={160} value={draft.place} onChange={event => setDraft({ ...draft, place: event.target.value })} placeholder="A cafe, trailhead, or favorite meeting spot" /></label>
      <label>A note <span className="optional">optional</span><textarea rows={3} maxLength={500} value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} placeholder="Anything you'd like to bring or do?" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving || !sharedHobbies.includes(draft.hobby)}>{saving ? <LoaderCircle size={15} className="spin" /> : <Send size={15} />}{existing ? 'Send new proposal' : 'Send invitation'}</button></div>
    </form>
  </dialog>
}

export default function ActivityPlans({ current, plans, planningWith, onClose, onChanged }: Props) {
  const [tab, setTab] = useState<'upcoming' | 'invitations' | 'history'>('upcoming')
  const [editing, setEditing] = useState<Meetup | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [cancelPlan, setCancelPlan] = useState<Meetup | null>(null)
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(timer)
  }, [message])
  const now = Date.now()
  const isFuture = (plan: Meetup) => new Date(plan.startsAtUtc).getTime() > now
  const upcoming = plans.filter(plan => plan.status === 'confirmed' && new Date(plan.startsAtUtc).getTime() + plan.durationMinutes * 60000 > now)
  const invitations = plans.filter(plan => plan.status === 'pending' && isFuture(plan))
  const history = plans.filter(plan => !upcoming.includes(plan) && !invitations.includes(plan))
  const visible = tab === 'upcoming' ? upcoming : tab === 'invitations' ? invitations : history
  const partner = planningWith ?? editing?.partner
  const respond = async (plan: Meetup, action: 'accept' | 'decline' | 'cancel') => {
    if (busy !== null) return
    setBusy(plan.id)
    setError('')
    setMessage('')
    try {
      await communityApi(`meetups/${plan.id}/respond`, { method: 'POST', body: JSON.stringify({ action, revision: plan.revision }) })
      setCancelPlan(null)
      setMessage(action === 'accept' ? 'Confirmed. See you there!' : action === 'decline' ? 'Invitation declined.' : 'Plan cancelled.')
      if (action === 'accept') setTab('upcoming')
      onChanged()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to update this plan.'); onChanged() }
    finally { setBusy(null) }
  }

  return <section className="activity-plans" aria-label="Activity plans">
    <div className="plans-heading"><div><CalendarDays size={19} /><h2>Your plans</h2></div><div className="plans-heading-right"><span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span><button className="icon-button" title="Refresh plans" aria-label="Refresh plans" onClick={onChanged}><RefreshCw size={15} /></button></div></div>
    <div className="plans-tabs" role="group" aria-label="Plan views">{(['upcoming', 'invitations', 'history'] as const).map(item => <button key={item} className={tab === item ? 'active' : ''} aria-pressed={tab === item} onClick={() => setTab(item)}>{item === 'upcoming' ? 'Upcoming' : item === 'invitations' ? 'Invitations' : 'History'}<span>{item === 'upcoming' ? upcoming.length : item === 'invitations' ? invitations.length : history.length}</span></button>)}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="plan-feedback" role="status"><Check size={14} />{message}<button className="icon-button" title="Dismiss" aria-label="Dismiss plan notification" onClick={() => setMessage('')}><X size={13} /></button></p>}
    {!visible.length ? <div className="plans-empty"><CalendarClock size={24} /><span>{tab === 'upcoming' ? 'No upcoming activities yet.' : tab === 'invitations' ? 'No open invitations.' : 'No past activities.'}</span></div> : <div className="plans-list">{visible.map(plan => <article className="plan-row" key={plan.id}>
      <div className={`plan-date-block ${plan.status === 'confirmed' ? 'confirmed' : ''}`}><span>{new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(plan.startsAtUtc))}</span><strong>{new Date(plan.startsAtUtc).getDate()}</strong></div>
      <div className="plan-details"><div className="plan-title"><h3>{plan.hobby} <span>with {plan.partner.name}</span></h3><span className={`plan-status status-${plan.status}`}>{plan.status === 'pending' ? isFuture(plan) ? plan.awaitingYourResponse ? 'Your response needed' : 'Awaiting reply' : 'Expired' : plan.status === 'confirmed' && !upcoming.includes(plan) ? 'Completed' : plan.status === 'confirmed' ? 'Confirmed' : plan.status === 'declined' ? 'Declined' : 'Cancelled'}</span></div>
        <div className="plan-meta"><span><Clock size={12} /><time dateTime={plan.startsAtUtc}>{formatDate(plan.startsAtUtc)} at {formatTime(plan.startsAtUtc)}</time><span className="plan-duration">{plan.durationMinutes} min</span></span><span><MapPin size={12} />{plan.place}</span></div>
        {plan.notes && <p className="plan-notes">{plan.notes}</p>}
        <div className="plan-actions">
          {plan.status === 'pending' && isFuture(plan) && plan.awaitingYourResponse && <><button className="button primary" disabled={busy !== null} onClick={() => void respond(plan, 'accept')}>{busy === plan.id ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}Accept time</button><button className="button secondary" disabled={busy !== null} onClick={() => { setEditing(plan); setError('') }}><CalendarClock size={14} />Suggest another time</button><button className="text-button decline-plan" disabled={busy !== null} onClick={() => void respond(plan, 'decline')}>Decline</button></>}
          {plan.status === 'confirmed' && upcoming.includes(plan) && <a className="button secondary calendar-link" href={calendarLink(plan)} target="_blank" rel="noopener noreferrer"><CalendarPlus size={14} />Google Calendar<ExternalLink size={11} /></a>}
          {isFuture(plan) && (plan.status === 'confirmed' || (plan.status === 'pending' && !plan.awaitingYourResponse)) && <button className="text-button cancel-plan" disabled={busy !== null} onClick={() => setCancelPlan(plan)}><X size={13} />{plan.status === 'confirmed' ? 'Cancel activity' : 'Withdraw invitation'}</button>}
        </div>
        {cancelPlan?.id === plan.id && <div className="cancel-confirm"><span>{plan.status === 'confirmed' ? 'Cancel this activity for both of you?' : 'Withdraw this invitation?'}</span><button className="text-button" disabled={busy !== null} onClick={() => void respond(plan, 'cancel')}>Yes, cancel</button><button className="text-button" disabled={busy !== null} onClick={() => setCancelPlan(null)}>Keep plan</button></div>}
      </div>
    </article>)}</div>}
    {partner && <PlanEditor key={editing?.id ?? partner.id} current={current} partner={partner} existing={planningWith ? null : editing} onClose={() => { setEditing(null); onClose() }} onSaved={() => { setEditing(null); onClose(); setTab('invitations'); setMessage('Proposal sent. Waiting for the other person to confirm.'); onChanged() }} />}
  </section>
}
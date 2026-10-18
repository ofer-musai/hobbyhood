import { useState, type FormEvent } from 'react'
import { Check, LoaderCircle, LocateFixed, Plus, Trash2 } from 'lucide-react'
import { communityApi, type HobbyGroup, type Profile } from '../../api/communityApi'
import { newTimeDraft, serializeTime } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import TimeFields from './TimeFields'

interface Props {
  current: Profile
  hobbies: string[]
  existing?: HobbyGroup
  onClose: () => void
  onSaved: (id: number) => void
}

export default function GroupEditor({ current, hobbies, existing, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState({ name: existing?.name ?? '', description: existing?.description ?? '', hobby: existing?.hobby ?? current.hobbies[0] ?? hobbies[0],
    location: existing?.location ?? '', latitude: existing?.latitude ?? current.latitude, longitude: existing?.longitude ?? current.longitude })
  const [times, setTimes] = useState([newTimeDraft()])
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  const locate = () => {
    if (!navigator.geolocation) { setError('Location is unavailable. Enter meeting coordinates.'); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(position => {
      setDraft(value => ({ ...value, latitude: Number(position.coords.latitude.toFixed(5)), longitude: Number(position.coords.longitude.toFixed(5)) }))
      setLocating(false)
    }, () => { setLocating(false); setError('Location permission was unavailable. Enter coordinates manually.') }, { timeout: 12000 })
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await communityApi<{ id: number }>(existing ? `groups/${existing.id}` : 'groups', { method: existing ? 'PUT' : 'POST',
        body: JSON.stringify({ ...draft, ...(existing ? {} : { timeOptions: times.map(serializeTime) }) }) })
      onSaved(result.id)
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to save the group.') }
    finally { setSaving(false) }
  }
  return <Dialog title={existing ? 'Edit group' : 'Create a group'} className="group-editor" onClose={onClose} busy={saving}>
    <form className="group-form" onSubmit={event => void submit(event)}>
      <label>Group name<input required maxLength={100} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="Saturday trail club" /></label>
      <label>Hobby<select value={draft.hobby} onChange={event => setDraft({ ...draft, hobby: event.target.value })}>{hobbies.map(hobby => <option key={hobby}>{hobby}</option>)}</select></label>
      <label>Description<textarea rows={3} maxLength={1500} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} placeholder="What brings your group together?" /></label>
      <label>Meeting location<input required maxLength={160} value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} placeholder="Public venue, address, or park entrance" /></label>
      <div className="field-heading"><span>Meeting coordinates</span><button type="button" className="text-button" onClick={locate} disabled={locating}>{locating ? <LoaderCircle size={14} className="spin" /> : <LocateFixed size={14} />}Use my location</button></div>
      <div className="form-row"><label>Latitude<input required type="number" step="any" min={-90} max={90} value={draft.latitude} onChange={event => setDraft({ ...draft, latitude: Number(event.target.value) })} /></label><label>Longitude<input required type="number" step="any" min={-180} max={180} value={draft.longitude} onChange={event => setDraft({ ...draft, longitude: Number(event.target.value) })} /></label></div>
      {!existing && <fieldset className="candidate-times"><legend>Candidate meeting times</legend>{times.map((time, index) => <div className="candidate-time" key={index}><div className="field-heading"><strong>Option {index + 1}</strong><button type="button" className="icon-button" title={`Remove time ${index + 1}`} aria-label={`Remove time ${index + 1}`} disabled={times.length === 1} onClick={() => setTimes(times.filter((_, position) => position !== index))}><Trash2 size={15} /></button></div><TimeFields value={time} notes={false} onChange={value => setTimes(times.map((item, position) => position === index ? value : item))} /></div>)}<button type="button" className="text-button" disabled={times.length >= 8} onClick={() => setTimes([...times, newTimeDraft()])}><Plus size={15} />Add another time</button></fieldset>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving || locating}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{existing ? 'Save changes' : 'Create group'}</button></div>
    </form>
  </Dialog>
}
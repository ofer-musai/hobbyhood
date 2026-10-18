import { useState, type FormEvent } from 'react'
import { Check, LoaderCircle, LogOut } from 'lucide-react'
import { communityApi, type Profile, type ProfileInput } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Dialog from '../shared/Dialog'
import ProfileForm from './ProfileForm'

interface Props {
  current: Profile
  hobbies: string[]
  onClose: () => void
  onSaved: (profile: Profile) => void
  onLogout: () => void
}

export default function ProfileDialog({ current, hobbies, onClose, onSaved, onLogout }: Props) {
  const [draft, setDraft] = useState<ProfileInput>({ ...current, hobbies: [...current.hobbies] })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try { onSaved(await communityApi<Profile>('me', { method: 'PUT', body: JSON.stringify(draft) })) }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to save your profile.') }
    finally { setSaving(false) }
  }
  return <Dialog title="Your little corner" onClose={onClose} busy={saving}>
    <div className="edit-profile-intro"><Avatar profile={current} /><div><strong>{current.name}</strong><span>{current.email}</span></div><button className="icon-button" title="Log out" aria-label="Log out" disabled={saving} onClick={onLogout}><LogOut size={19} /></button></div>
    <form onSubmit={event => void save(event)}><ProfileForm value={draft} onChange={setDraft} hobbies={hobbies} />{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving || !draft.hobbies.length}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}Save profile</button></div></form>
  </Dialog>
}
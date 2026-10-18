import { useState } from 'react'
import { Check, LocateFixed, LoaderCircle, MapPin } from 'lucide-react'
import { defaultHobbies, locations, type ProfileInput } from '../../api/communityApi'

interface Props {
  value: ProfileInput
  onChange: (profile: ProfileInput) => void
  hobbies?: string[]
}

export default function ProfileForm({ value, onChange, hobbies = defaultHobbies }: Props) {
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const update = (patch: Partial<ProfileInput>) => onChange({ ...value, ...patch })
  const locate = () => {
    if (!navigator.geolocation) { setLocationError('Location is unavailable in this browser. Enter coordinates below.'); return }
    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(position => {
      update({ latitude: Number(position.coords.latitude.toFixed(4)), longitude: Number(position.coords.longitude.toFixed(4)), location: 'My current location' })
      setLocating(false)
    }, () => { setLocationError('Location access was unavailable. Choose an area or enter coordinates.'); setLocating(false) }, { timeout: 12000 })
  }

  return <div className="profile-fields">
    <label>Full name<input required maxLength={80} value={value.name} onChange={event => update({ name: event.target.value })} placeholder="Your name" autoComplete="name" /></label>
    <label>About you<textarea maxLength={500} value={value.bio} onChange={event => update({ bio: event.target.value })} placeholder="What does a good weekend look like?" rows={3} /></label>
    <div className="field-heading"><span><MapPin size={15} /> Your area</span><button type="button" className="text-button" onClick={locate} disabled={locating}>{locating ? <LoaderCircle size={14} className="spin" /> : <LocateFixed size={14} />} Use my location</button></div>
    <label className="sr-only" htmlFor="area-preset">Choose an area</label>
    <select id="area-preset" value={locations.some(location => location.name === value.location) ? value.location : ''} onChange={event => {
      const location = locations.find(location => location.name === event.target.value)
      if (location) update({ location: location.name, latitude: location.latitude, longitude: location.longitude })
    }}>
      <option value="" disabled>Custom location</option>
      {locations.map(location => <option key={location.name}>{location.name}</option>)}
    </select>
    <details className="coordinate-fields"><summary>Location details</summary>
      <label>Area name<input required maxLength={120} value={value.location} onChange={event => update({ location: event.target.value })} /></label>
      <div className="form-row"><label>Latitude<input type="number" step="any" min={-90} max={90} required value={value.latitude} onChange={event => update({ latitude: Number(event.target.value) })} /></label><label>Longitude<input type="number" step="any" min={-180} max={180} required value={value.longitude} onChange={event => update({ longitude: Number(event.target.value) })} /></label></div>
    </details>
    {locationError && <p className="form-error" role="alert">{locationError}</p>}
    <fieldset className="hobby-picker"><legend>Your hobbies <span>{value.hobbies.length}/8 selected</span></legend>
      <div className="hobby-options">{hobbies.map(hobby => <label key={hobby} className={`hobby-option ${value.hobbies.includes(hobby) ? 'checked' : ''}`}>
        <input type="checkbox" checked={value.hobbies.includes(hobby)} disabled={!value.hobbies.includes(hobby) && value.hobbies.length >= 8} onChange={() => update({ hobbies: value.hobbies.includes(hobby) ? value.hobbies.filter(item => item !== hobby) : [...value.hobbies, hobby] })} />
        {value.hobbies.includes(hobby) && <Check size={13} />}{hobby}
      </label>)}</div>
    </fieldset>
  </div>
}
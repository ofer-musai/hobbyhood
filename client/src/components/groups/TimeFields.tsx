import { Clock } from 'lucide-react'
import { weekdays, type TimeDraft } from '../../utils/groups'

export default function TimeFields({ value, onChange, notes = true }: { value: TimeDraft; onChange: (value: TimeDraft) => void; notes?: boolean }) {
  return <div className="time-fields">
    <div className="form-row"><label>Day of the week<select value={value.dayOfWeek} onChange={event => onChange({ ...value, dayOfWeek: Number(event.target.value) })}>{weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label><label>Time<input required type="time" step={60} value={value.time} onChange={event => onChange({ ...value, time: event.target.value })} /></label></div>
    <label>Duration<select value={value.durationMinutes} onChange={event => onChange({ ...value, durationMinutes: Number(event.target.value) })}>{[15, 30, 45, 60, 90, 120, 180, 240, 480].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>
    <span className="time-zone"><Clock size={12} />{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
    {notes && <label>Note <span className="optional">optional</span><textarea rows={2} maxLength={500} value={value.notes} onChange={event => onChange({ ...value, notes: event.target.value })} /></label>}
  </div>
}
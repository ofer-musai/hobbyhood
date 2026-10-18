import { Clock } from 'lucide-react'
import { localDateTime, type TimeDraft } from '../../utils/groups'

export default function TimeFields({ value, onChange, notes = true }: { value: TimeDraft; onChange: (value: TimeDraft) => void; notes?: boolean }) {
  return <div className="time-fields">
    <div className="form-row"><label>Date and time<input required type="datetime-local" min={localDateTime(new Date())} step={60} value={value.startsAt} onChange={event => onChange({ ...value, startsAt: event.target.value })} /></label>
      <label>Duration<select value={value.durationMinutes} onChange={event => onChange({ ...value, durationMinutes: Number(event.target.value) })}>{[15, 30, 45, 60, 90, 120, 180, 240, 480].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label></div>
    <span className="time-zone"><Clock size={12} />{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
    {notes && <label>Note <span className="optional">optional</span><textarea rows={2} maxLength={500} value={value.notes} onChange={event => onChange({ ...value, notes: event.target.value })} /></label>}
  </div>
}
import { Check, Trash2, Users, X } from 'lucide-react'
import type { GroupDetail } from '../../api/communityApi'
import Avatar from '../shared/Avatar'

interface Props {
  detail: GroupDetail
  busy: boolean
  onDecision: (id: number, action: 'approve' | 'decline') => void
  onRemove: (id: number, name: string) => void
}

export default function GroupMembers({ detail, busy, onDecision, onRemove }: Props) {
  const owner = detail.group.membershipStatus === 'owner'
  const members = [detail.group.owner, ...detail.members.filter(profile => profile.id !== detail.group.owner.id)]
  return <section className="group-members" aria-label="Group members">
    {owner && <><h2>Join requests <span>{detail.requests.length}</span></h2>{!detail.requests.length && <p className="muted">No pending requests.</p>}{detail.requests.map(profile => <article className="member-row" key={profile.id}><Avatar profile={profile} /><div><strong>{profile.name}</strong><span>{profile.bio || profile.location}</span></div><button className="button primary" disabled={busy} onClick={() => onDecision(profile.id, 'approve')}><Check size={14} />Approve</button><button className="icon-button" disabled={busy} title={`Decline ${profile.name}`} aria-label={`Decline ${profile.name}`} onClick={() => onDecision(profile.id, 'decline')}><X size={17} /></button></article>)}</>}
    <h2 data-panel-section="members" tabIndex={-1}><Users size={18} />Members <span>{members.length}</span></h2>{members.map(profile => <article className="member-row" key={profile.id}><Avatar profile={profile} /><div><strong>{profile.name}{profile.id === detail.group.owner.id && <span className="owner-label">Owner</span>}</strong><span>{profile.bio || profile.location}</span></div>{owner && profile.id !== detail.group.owner.id && <button className="icon-button" disabled={busy} title={`Remove ${profile.name}`} aria-label={`Remove ${profile.name}`} onClick={() => onRemove(profile.id, profile.name)}><Trash2 size={16} /></button>}</article>)}
  </section>
}
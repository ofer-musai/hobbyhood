import { useState } from 'react'
import type { Profile } from '../../api/communityApi'

export default function Avatar({ profile, className = '' }: { profile: Profile; className?: string }) {
  const [failedSource, setFailedSource] = useState('')
  return profile.avatar && failedSource !== profile.avatar
    ? <img className={`avatar ${className}`} src={profile.avatar} alt={profile.name} onError={() => setFailedSource(profile.avatar)} />
    : <span className={`avatar avatar-fallback ${className}`} aria-label={profile.name}>{profile.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
}
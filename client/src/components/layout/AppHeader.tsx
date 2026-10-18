import { ChevronDown, Compass, Users } from 'lucide-react'
import type { Profile } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Brand from '../shared/Brand'

interface Props {
  current: Profile
  view: string
  onNavigate: (view: 'discover' | 'groups') => void
  onProfile: () => void
}

export default function AppHeader({ current, view, onNavigate, onProfile }: Props) {
  return <header className="app-header">
    <Brand />
    <nav className="header-nav" aria-label="Main navigation">
      <button aria-label="Discover groups" title="Discover groups" className={view === 'discover' ? 'active' : ''} onClick={() => onNavigate('discover')}><Compass size={17} /><span>Discover</span></button>
      <button aria-label="My groups" title="My groups" className={view === 'groups' ? 'active' : ''} onClick={() => onNavigate('groups')}><Users size={17} /><span>My groups</span></button>
    </nav>
    <div className="header-right"><span className="local-label"><span /> A LITTLE MORE LOCAL</span><button className="profile-trigger" onClick={onProfile} title="Edit your profile"><Avatar profile={current} /><span>{current.name.split(' ')[0]}<ChevronDown size={13} /></span></button></div>
  </header>
}
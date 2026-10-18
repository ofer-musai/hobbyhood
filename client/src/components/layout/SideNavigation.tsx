import { CircleHelp, Compass, LogOut, UserRound, Users } from 'lucide-react'

interface Props {
  view: string
  onNavigate: (view: 'discover' | 'groups') => void
  onProfile: () => void
  onHelp: () => void
  onLogout: () => void
}

export default function SideNavigation({ view, onNavigate, onProfile, onHelp, onLogout }: Props) {
  return <aside className="side-rail" aria-label="Quick navigation">
    <div className="rail-top"><button title="Discover groups" aria-label="Discover groups" className={view === 'discover' ? 'active' : ''} onClick={() => onNavigate('discover')}><Compass size={22} /></button><button title="My groups" aria-label="My groups" className={view === 'groups' ? 'active' : ''} onClick={() => onNavigate('groups')}><Users size={22} /></button><button title="My profile" aria-label="My profile" onClick={onProfile}><UserRound size={22} /></button></div>
    <div className="rail-bottom"><button title="About hobbyhood" aria-label="About hobbyhood" onClick={onHelp}><CircleHelp size={21} /></button><button title="Log out" aria-label="Log out" onClick={onLogout}><LogOut size={21} /></button><span className="rail-dot" /></div>
  </aside>
}
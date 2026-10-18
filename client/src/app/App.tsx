import { LoaderCircle } from 'lucide-react'
import useSession from '../hooks/useSession'
import AuthPage from '../pages/AuthPage'
import Brand from '../components/shared/Brand'
import CommunityWorkspace from './CommunityWorkspace'
import '../styles/GroupApp.css'

export default function App() {
  const session = useSession()
  if (session.initializing) return <div className="initial-loading"><Brand /><LoaderCircle className="spin" size={25} /></div>
  if (!session.current) return <>
    {session.error && <div className="server-banner" role="alert">{session.error}<button onClick={() => location.reload()}>Retry</button></div>}
    <AuthPage onLogin={session.login} />
  </>
  return <CommunityWorkspace key={session.current.id} current={session.current} hobbies={session.hobbies} onSessionChange={session.setCurrent} />
}
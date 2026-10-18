import { useState, type FormEvent } from 'react'
import { ArrowRight, Compass, Heart, LoaderCircle, MapPin } from 'lucide-react'
import { communityApi, emptyProfile, type Profile, type ProfileInput } from '../api/communityApi'
import ProfileForm from '../components/profile/ProfileForm'
import Brand from '../components/shared/Brand'

export default function AuthPage({ onLogin }: { onLogin: (profile: Profile) => void }) {
  const [register, setRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [profile, setProfile] = useState<ProfileInput>({ ...emptyProfile, hobbies: [...emptyProfile.hobbies] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event?: FormEvent, demo = false) => {
    event?.preventDefault()
    setBusy(true)
    setError('')
    try {
      onLogin(await communityApi<Profile>(demo ? 'demo' : register ? 'register' : 'login', { method: 'POST', body: JSON.stringify({ ...profile, email, password }) }))
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to sign in.') }
    finally { setBusy(false) }
  }
  return <div className="auth-page">
    <section className="auth-photo">
      <img src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1800&q=85" alt="Friends enjoying an afternoon outside together" />
      <Brand />
      <div className="auth-photo-caption"><span className="eyebrow">GOOD DAYS. GREAT COMPANY.</span><h1>Life's better<br />in good company.</h1><span className="photo-location"><MapPin size={15} /> Somewhere close to home</span></div>
      <span className="photo-credit">A little more offline. A lot more together.</span>
    </section>
    <main className="auth-main">
      <div className="auth-mobile-brand"><Brand /></div>
      <div className={`auth-form-wrap ${register ? 'register-wrap' : ''}`}>
        <span className="auth-kicker"><span /> YOUR NEXT GROUP IS CLOSE BY</span>
        <h2>{register ? 'Make yourself at home.' : 'Welcome to the neighborhood.'}</h2>
        <p className="muted">{register ? 'Make room for something you love.' : 'Good to have you here. Come on in.'}</p>
        <div className="auth-tabs"><button className={!register ? 'active' : ''} onClick={() => { setRegister(false); setError('') }}>Log in</button><button className={register ? 'active' : ''} onClick={() => { setRegister(true); setError('') }}>Create an account</button></div>
        <form onSubmit={event => void submit(event)}>
          {register && <ProfileForm value={profile} onChange={setProfile} />}
          <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 10 characters' : 'Your password'} required minLength={register ? 10 : 1} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button primary auth-submit" disabled={busy || (register && !profile.hobbies.length)}>{busy ? <LoaderCircle className="spin" size={18} /> : <>{register ? 'Create account' : 'Log in'}<ArrowRight size={18} /></>}</button>
        </form>
        {import.meta.env.DEV && <><div className="divider"><span />or take a look around<span /></div><button className="button demo-button" disabled={busy} onClick={() => void submit(undefined, true)}><Compass size={18} /> Explore the demo<ArrowRight size={17} /></button></>}
        <div className="auth-note"><Heart size={14} /> Good company, close to home.</div>
      </div>
      <footer className="auth-footer">hobbyhood &copy; {new Date().getFullYear()}<span>A little closer, together.</span></footer>
    </main>
  </div>
}
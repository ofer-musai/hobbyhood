import { lazy, Suspense, useDeferredValue, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDownUp, ArrowLeft, ArrowRight, CalendarPlus, Camera, Check, ChevronDown, Coffee, Compass, Footprints, Heart, LayoutList, LoaderCircle, LogOut, Map, MapPin, Mountain, Search, Settings2, SlidersHorizontal, Sparkles, Users, UserRound, UserRoundPlus, X, Bike, CircleHelp } from 'lucide-react'
import { ApiError, communityApi, defaultHobbies, emptyProfile, type Connection, type Meetup, type Person, type Profile, type ProfileInput } from './communityApi'
import ProfileForm from './components/ProfileForm'
import ActivityPlans from './components/ActivityPlans'
import './App.css'

const PeopleMap = lazy(() => import('./components/PeopleMap'))

function Brand() {
  return <div className="brand"><span className="brand-symbol"><Sparkles size={23} strokeWidth={2.2} /></span>hobbyhood<span className="brand-period">.</span></div>
}

function Avatar({ profile, className = '' }: { profile: Profile; className?: string }) {
  const [failed, setFailed] = useState(false)
  return profile.avatar && !failed ? <img className={`avatar ${className}`} src={profile.avatar} alt={profile.name} onError={() => setFailed(true)} /> : <span className={`avatar avatar-fallback ${className}`} aria-label={profile.name}>{profile.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
}

function HobbyIcon({ hobby, size = 15 }: { hobby: string; size?: number }) {
  if (hobby === 'Hiking') return <Mountain size={size} />
  if (hobby === 'Photography') return <Camera size={size} />
  if (hobby === 'Coffee') return <Coffee size={size} />
  if (hobby === 'Cycling') return <Bike size={size} />
  if (hobby === 'Running') return <Footprints size={size} />
  return <Heart size={size} />
}

function Dialog({ title, children, onClose, className = '' }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby={titleId} className={`dialog ${className}`} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="dialog-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} title="Close" aria-label="Close"><X size={21} /></button></div>
    {children}
  </dialog>
}

function Auth({ onLogin }: { onLogin: (profile: Profile) => void }) {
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
        <span className="auth-kicker"><span /> YOUR PEOPLE ARE OUT THERE</span>
        <h2>{register ? 'Make yourself at home.' : 'Welcome to the neighborhood.'}</h2>
        <p className="muted">{register ? 'A new connection starts with you.' : 'Good to have you here. Come on in.'}</p>
        <div className="auth-tabs"><button className={!register ? 'active' : ''} onClick={() => { setRegister(false); setError('') }}>Log in</button><button className={register ? 'active' : ''} onClick={() => { setRegister(true); setError('') }}>Create an account</button></div>
        <form onSubmit={event => void submit(event)}>
          {register && <ProfileForm value={profile} onChange={setProfile} />}
          <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 10 characters' : 'Your password'} required minLength={register ? 10 : 1} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button primary auth-submit" disabled={busy || (register && !profile.hobbies.length)}>{busy ? <LoaderCircle className="spin" size={18} /> : <>{register ? 'Create account' : 'Log in'}<ArrowRight size={18} /></>}</button>
        </form>
        {import.meta.env.DEV && <><div className="divider"><span />or take a look around<span /></div><button className="button demo-button" disabled={busy} onClick={() => void submit(undefined, true)}><Compass size={18} /> Explore the demo<ArrowRight size={17} /></button></>}
        <div className="auth-note"><Heart size={14} /> Made for real connections, close to home.</div>
      </div>
      <footer className="auth-footer">hobbyhood &copy; {new Date().getFullYear()}<span>A little closer, together.</span></footer>
    </main>
  </div>
}

export default function App() {
  const [current, setCurrent] = useState<Profile | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [hobbies, setHobbies] = useState(defaultHobbies)
  const [people, setPeople] = useState<Person[]>([])
  const [connections, setConnections] = useState<Connection[]>([])
  const [plans, setPlans] = useState<Meetup[]>([])
  const [planningWith, setPlanningWith] = useState<Profile | null>(null)
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [hobby, setHobby] = useState('')
  const [radius, setRadius] = useState(10)
  const [sort, setSort] = useState('recommended')
  const [view, setView] = useState<'discover' | 'connections'>('discover')
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [revision, setRevision] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileDraft, setProfileDraft] = useState<ProfileInput>(emptyProfile)
  const [profileError, setProfileError] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const cardRefs = useRef(new globalThis.Map<number, HTMLElement>())
  const selected = people.find(person => person.profile.id === selectedId)

  useEffect(() => {
    communityApi<Profile>('me').then(setCurrent).catch(error => {
      if (!(error instanceof ApiError && error.status === 401)) setError('The server is unavailable. Please check that the API is running and try again.')
    }).finally(() => setInitializing(false))
    communityApi<string[]>('hobbies').then(setHobbies).catch(() => {})
  }, [])

  useEffect(() => {
    if (!current) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setLoading(true)
      setError('')
      const query = new URLSearchParams({ search: deferredSearch, hobby, radius: String(radius), sort })
      communityApi<Person[]>(`people?${query}`, { signal: controller.signal }).then(result => {
        setPeople(result)
        setSelectedId(id => result.some(person => person.profile.id === id) ? id : null)
      }).catch(error => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) setCurrent(null)
        else setError(error instanceof Error ? error.message : 'Unable to load people.')
      }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [current, deferredSearch, hobby, radius, sort, revision])

  useEffect(() => {
    if (!current) return
    const controller = new AbortController()
    const refresh = () => {
      Promise.all([
        communityApi<Connection[]>('connections', { signal: controller.signal }),
        communityApi<Meetup[]>('meetups', { signal: controller.signal }),
      ]).then(([updatedConnections, updatedPlans]) => {
        if (controller.signal.aborted) return
        setConnections(updatedConnections)
        setPlans(updatedPlans)
      }).catch(error => {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Unable to load connections and plans.')
      })
    }
    refresh()
    const interval = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { controller.abort(); clearInterval(interval); window.removeEventListener('focus', refresh) }
  }, [current, revision, view])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const openProfile = () => {
    if (!current) return
    setProfileDraft({ ...current, hobbies: [...current.hobbies] })
    setProfileError('')
    setProfileOpen(true)
  }
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setProfileError('')
    try {
      setCurrent(await communityApi<Profile>('me', { method: 'PUT', body: JSON.stringify(profileDraft) }))
      setProfileOpen(false)
      setToast('Profile updated. Looking good!')
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Unable to save your profile.') }
    finally { setSaving(false) }
  }
  const connect = async (id: number, remove = false) => {
    if (busyId !== null) return
    setBusyId(id)
    try {
      const result = await communityApi<{ status: string } | undefined>(`connections/${id}`, { method: remove ? 'DELETE' : 'POST' })
      setRevision(value => value + 1)
      setToast(remove ? 'Connection removed.' : result?.status === 'accepted' ? "You're connected!" : 'Connection request sent.')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Unable to update connection.') }
    finally { setBusyId(null) }
  }
  const logout = async () => {
    try {
      await communityApi('logout', { method: 'POST' })
      setCurrent(null); setPeople([]); setConnections([]); setPlans([]); setPlanningWith(null); setSelectedId(null); setView('discover'); setSearch(''); setHobby(''); setError('')
    } catch { setToast('Unable to log out. Please try again.') }
  }
  const selectPerson = (id: number, fromMap = false) => {
    setSelectedId(id)
    if (fromMap) cardRefs.current.get(id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
  const connectionButton = (person: Person) => {
    const connected = person.connectionStatus === 'accepted'
    const sent = person.connectionStatus === 'pending' && !person.incoming
    return <button className={`button connect-button ${connected || sent ? 'requested' : ''}`} disabled={busyId !== null || connected || sent} onClick={event => { event.stopPropagation(); void connect(person.profile.id) }}>
      {busyId === person.profile.id ? <LoaderCircle size={15} className="spin" /> : connected || sent ? <Check size={15} /> : <UserRoundPlus size={15} />}
      {connected ? 'Connected' : sent ? 'Requested' : person.incoming ? 'Accept request' : 'Connect'}
    </button>
  }

  if (initializing) return <div className="initial-loading"><Brand /><LoaderCircle className="spin" size={25} /></div>
  if (!current) return <>{error && <div className="server-banner" role="alert">{error}<button onClick={() => location.reload()}>Retry</button></div>}<Auth onLogin={profile => { setCurrent(profile); setError('') }} /></>

  return <div className="app-shell">
    <header className="app-header">
      <Brand />
      <nav className="header-nav" aria-label="Main navigation">
        <button className={view === 'discover' ? 'active' : ''} onClick={() => setView('discover')}><Compass size={17} />Discover</button>
        <button className={view === 'connections' ? 'active' : ''} onClick={() => setView('connections')}><Users size={17} />My connections{(connections.some(connection => connection.incoming && connection.status === 'pending') || plans.some(plan => plan.awaitingYourResponse && new Date(plan.startsAtUtc).getTime() > Date.now())) && <span className="notification-dot" />}</button>
      </nav>
      <div className="header-right"><span className="local-label"><span /> A LITTLE MORE LOCAL</span><button className="profile-trigger" onClick={openProfile} title="Edit your profile"><Avatar profile={current} /><span>{current.name.split(' ')[0]}<ChevronDown size={13} /></span></button></div>
    </header>

    <aside className="side-rail" aria-label="Quick navigation">
      <div className="rail-top"><button title="Discover people" aria-label="Discover people" className={view === 'discover' ? 'active' : ''} onClick={() => setView('discover')}><Compass size={22} /></button><button title="My connections" aria-label="My connections" className={view === 'connections' ? 'active' : ''} onClick={() => setView('connections')}><Users size={22} /></button><button title="My profile" aria-label="My profile" onClick={openProfile}><UserRound size={22} /></button></div>
      <div className="rail-bottom"><button title="About hobbyhood" aria-label="About hobbyhood" onClick={() => setHelpOpen(true)}><CircleHelp size={21} /></button><button title="Log out" aria-label="Log out" onClick={() => void logout()}><LogOut size={21} /></button><span className="rail-dot" /></div>
    </aside>

    <main className="workspace">
      {view === 'discover' ? <>
        <section className="discovery-heading">
          <div><div className="eyebrow"><span className="tiny-sun" /> AROUND YOUR CORNER</div><h1>People nearby<span className="heading-dot">.</span></h1><p>Your interests. Your neighborhood. Your kind of people.</p></div>
          <button className="location-button" onClick={openProfile}><span className="location-icon"><MapPin size={20} /></span><span><small>YOUR NEIGHBORHOOD</small><strong>{current.location}<ChevronDown size={15} /></strong></span></button>
        </section>

        <section className="discovery-tools" aria-label="Search and filters">
          <div className="search-row"><label className="search-box"><Search size={19} /><input aria-label="Search people or hobbies" placeholder="Search a name, hobby, or a little of both..." value={search} onChange={event => setSearch(event.target.value)} />{search && <button title="Clear search" aria-label="Clear search" onClick={() => setSearch('')}><X size={16} /></button>}</label>
          <label className="distance-select"><MapPin size={16} /><select aria-label="Search radius" value={radius} onChange={event => setRadius(Number(event.target.value))}>{[1, 2, 5, 10, 25, 50, 100].map(value => <option value={value} key={value}>Within {value} km</option>)}</select><ChevronDown size={14} /></label>
          <button className={`button filters-button ${filtersOpen ? 'active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><SlidersHorizontal size={17} />Filters{hobby && <span className="filter-count">1</span>}</button></div>
          <div className="hobbies-row" aria-label="Hobby filters"><button className={`hobby-filter ${!hobby ? 'active' : ''}`} onClick={() => setHobby('')}><Sparkles size={15} />For you</button>{current.hobbies.map(item => <button key={item} className={`hobby-filter ${hobby === item ? 'active' : ''}`} onClick={() => setHobby(hobby === item ? '' : item)}><HobbyIcon hobby={item} />{item}</button>)}<span className="hobbies-separator" /><button className="edit-hobbies" onClick={openProfile}><Settings2 size={15} />Edit interests</button></div>
          {filtersOpen && <div className="expanded-filters"><label>Hobby<select aria-label="All hobby filters" value={hobby} onChange={event => setHobby(event.target.value)}><option value="">All shared interests</option>{hobbies.map(item => <option key={item}>{item}</option>)}</select></label><button className="text-button" onClick={() => { setHobby(''); setRadius(10); setSearch(''); setSort('recommended') }}>Reset filters</button><button className="icon-button" title="Close filters" aria-label="Close filters" onClick={() => setFiltersOpen(false)}><X size={18} /></button></div>}
        </section>

        <div className="mobile-view-toggle"><button className={mobileView === 'list' ? 'active' : ''} onClick={() => setMobileView('list')}><LayoutList size={16} />List</button><button className={mobileView === 'map' ? 'active' : ''} onClick={() => setMobileView('map')}><Map size={16} />Map</button></div>

        <div className={`discovery-split mobile-${mobileView}`}>
          <section className="results-panel" aria-label="Nearby people">
            <div className="results-heading"><span>{loading ? <LoaderCircle size={14} className="spin" /> : <span className="live-dot" />}<strong>{loading ? 'Finding people...' : `${people.length} people nearby`}</strong></span><label className="sort-label"><ArrowDownUp size={13} /><select aria-label="Sort people" value={sort} onChange={event => setSort(event.target.value)}><option value="recommended">Best match</option><option value="distance">Nearest first</option></select></label></div>
            <div className="results-list" aria-busy={loading}>
              {error ? <div className="empty-state" role="alert"><CircleHelp size={30} /><h3>Couldn't load your neighborhood</h3><p>{error}</p><button className="button primary" onClick={() => setRevision(value => value + 1)}>Try again</button></div> : !people.length && !loading ? <div className="empty-state"><Search size={32} /><h3>No neighbors just yet</h3><p>Try a wider distance or another interest.</p><button className="button primary" onClick={() => { setRadius(100); setHobby(''); setSearch('') }}>Widen search</button></div> : people.map((person, index) => <article key={person.profile.id} ref={element => { if (element) cardRefs.current.set(person.profile.id, element); else cardRefs.current.delete(person.profile.id) }} className={`person-card ${selectedId === person.profile.id ? 'selected' : ''}`}>
                <button className="person-main" aria-label={`Show ${person.profile.name} on map`} aria-pressed={selectedId === person.profile.id} onClick={() => selectPerson(person.profile.id)}>
                  <div className="person-top"><div className="avatar-wrap"><Avatar profile={person.profile} /><span className="person-number">{index + 1}</span></div><div className="person-title"><h2>{person.profile.name}</h2><span><MapPin size={12} />{person.profile.location}</span></div><span className="distance-badge">{person.distance < 1 ? `${Math.round(person.distance * 1000)} m` : `${person.distance} km`}</span></div>
                  <p className="person-bio">{person.profile.bio || 'A new face in the neighborhood.'}</p>
                  <div className="person-hobbies">{person.profile.hobbies.slice(0, 4).map(item => <span key={item} className={person.sharedHobbies.includes(item) ? 'shared' : ''}><HobbyIcon hobby={item} size={12} />{item}</span>)}</div>
                </button>
                <div className="person-bottom"><span className="shared-label"><span className="shared-dots"><i /><i /></span>{person.sharedHobbies.length} {person.sharedHobbies.length === 1 ? 'interest' : 'interests'} in common</span>{connectionButton(person)}</div>
              </article>)}
              {loading && !people.length && Array.from({ length: 3 }, (_, index) => <div className="skeleton-card" key={index}><span /><div /><p /><p /></div>)}
              {people.length > 0 && <div className="list-end"><span />A shared interest. A new beginning.<span /></div>}
            </div>
          </section>

          <section className="map-panel" aria-label="Map of nearby people">
            <Suspense fallback={<div className="initial-loading"><LoaderCircle size={24} className="spin" /></div>}><PeopleMap current={current} people={people} selectedId={selectedId} onSelect={id => selectPerson(id, true)} /></Suspense>
            <div className="map-area-pill"><span className="live-dot" />{current.location}<span className="map-pill-divider" /><span>{radius} km radius</span></div>
            <span className="map-privacy"><MapPin size={12} /> Approximate locations</span>
            {selected ? <div className="map-person-preview"><Avatar profile={selected.profile} /><div><strong>{selected.profile.name}</strong><span>{selected.sharedHobbies.length} shared interests &middot; {selected.distance} km away</span></div>{connectionButton(selected)}<button className="icon-button" title="Close preview" aria-label="Close preview" onClick={() => setSelectedId(null)}><X size={16} /></button></div> : <div className="map-legend"><span className="you-dot" />You<span className="legend-separator" /><span className="neighbor-dot" />Your people</div>}
          </section>
        </div>
      </> : <section className="connections-page"><div className="eyebrow">BETTER TOGETHER</div><h1>My connections<span className="heading-dot">.</span></h1><p className="muted">{connections.filter(connection => connection.status === 'accepted').length} connected &middot; {connections.filter(connection => connection.status === 'pending').length} pending</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <ActivityPlans current={current} plans={plans} planningWith={planningWith} onClose={() => setPlanningWith(null)} onChanged={() => setRevision(value => value + 1)} />
        {!connections.length ? <div className="empty-connections"><div className="empty-icon"><Users size={35} /></div><h2>A new friendship starts with hello.</h2><button className="button primary" onClick={() => setView('discover')}><Compass size={17} />Explore your neighborhood<ArrowRight size={17} /></button></div> : <div className="connection-grid">{connections.map(connection => <article className="connection-card" key={connection.profile.id}><Avatar profile={connection.profile} /><h2>{connection.profile.name}</h2><span className="muted"><MapPin size={13} />{connection.profile.location}</span><p>{connection.profile.bio}</p><div className="person-hobbies">{connection.profile.hobbies.map(item => <span className="shared" key={item}>{item}</span>)}</div><span className={`connection-status ${connection.status === 'accepted' ? 'accepted' : ''}`}>{connection.status === 'accepted' ? 'Connected' : connection.incoming ? 'Wants to connect with you' : 'Request sent'}</span><div className="connection-actions">{connection.status === 'accepted' && <button className="button primary" onClick={() => setPlanningWith(connection.profile)}><CalendarPlus size={15} />Plan activity</button>}{connection.incoming && connection.status === 'pending' && <button className="button primary" disabled={busyId !== null} onClick={() => void connect(connection.profile.id)}><Check size={15} />Accept</button>}<button className="button secondary" disabled={busyId !== null} onClick={() => void connect(connection.profile.id, true)}>{connection.status === 'accepted' ? 'Remove connection' : connection.incoming ? 'Decline' : 'Cancel request'}</button></div></article>)}</div>}
        <button className="text-button back-link" onClick={() => setView('discover')}><ArrowLeft size={16} />Back to discover</button>
      </section>}
    </main>

    {profileOpen && <Dialog title="Your little corner" onClose={() => setProfileOpen(false)}><div className="edit-profile-intro"><Avatar profile={current} /><div><strong>{current.name}</strong><span>{current.email}</span></div><button className="icon-button" title="Log out" aria-label="Log out" onClick={() => { setProfileOpen(false); void logout() }}><LogOut size={19} /></button></div><form onSubmit={event => void saveProfile(event)}><ProfileForm value={profileDraft} onChange={setProfileDraft} hobbies={hobbies} />{profileError && <p className="form-error" role="alert">{profileError}</p>}<div className="dialog-actions"><button type="button" className="button secondary" onClick={() => setProfileOpen(false)}>Cancel</button><button className="button primary" disabled={saving || !profileDraft.hobbies.length}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}Save profile</button></div></form></Dialog>}
    {helpOpen && <Dialog title="A little closer, together." onClose={() => setHelpOpen(false)}><div className="about-content"><Brand /><p>hobbyhood connects neighbors through the things they love.</p><p>Shared interests determine your matches. Distances are measured from your saved location, and map pins are approximate to protect privacy.</p><p>Connection requests stay pending until the other person accepts. Your email is never shared with other members.</p>{import.meta.env.DEV && <p className="demo-disclaimer">Demo community: seeded sample profiles in Tel Aviv. These are fictional people, not live accounts.</p>}</div></Dialog>}
    {toast && <div className="toast" role="status"><Check size={17} />{toast}<button title="Dismiss notification" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button></div>}
  </div>
}

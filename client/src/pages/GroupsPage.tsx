import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowDownUp, ChevronDown, Compass, LoaderCircle, MapPin, Plus, Search, Users, X } from 'lucide-react'
import type { Profile } from '../api/communityApi'
import useGroups from '../hooks/useGroups'
import GroupCard from '../components/groups/GroupCard'

const GroupDiscoveryMap = lazy(() => import('../components/groups/GroupDiscoveryMap'))

interface Props {
  current: Profile
  hobbies: string[]
  mine?: boolean
  revision: number
  onSessionChange: (profile: Profile | null) => void
  onCreate: () => void
  onProfile: () => void
}

export default function GroupsPage({ current, hobbies, mine = false, revision, onSessionChange, onCreate, onProfile }: Props) {
  const data = useGroups(current, mine, revision, onSessionChange)
  const [filter, setFilter] = useState('all')
  const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null)
  const [focusedGroupId, setFocusedGroupId] = useState<number | null>(null)
  const activeGroupId = hoveredGroupId ?? focusedGroupId
  const hobbyFilter = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (hobbyFilter.current && event.target instanceof Node && !hobbyFilter.current.contains(event.target)) hobbyFilter.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  const visible = mine ? data.groups.filter(group => (filter === 'all' || group.membershipStatus === filter) && `${group.name} ${group.hobby}`.toLowerCase().includes(data.search.toLowerCase())) : data.groups
  return <div className={`groups-page ${mine ? '' : 'discovery-page'}`}>
    <section className="groups-heading"><div><span className="eyebrow">{mine ? 'YOUR CIRCLES' : 'GOOD COMPANY, CLOSE BY'}</span><h1>{mine ? 'My groups' : 'Find your group'}<span className="heading-dot">.</span></h1><p>{mine ? `${data.groups.length} groups in your corner` : current.location}</p></div><button className="button primary" onClick={onCreate}><Plus size={17} />Create group</button></section>
    <section className="group-search" aria-label="Group search"><label className="search-box"><Search size={18} /><input aria-label="Search groups" placeholder="Search groups, hobbies, or places" value={data.search} onChange={event => data.setSearch(event.target.value)} />{data.search && <button title="Clear search" aria-label="Clear search" onClick={() => data.setSearch('')}><X size={15} /></button>}</label>
      {!mine && <><details className="hobby-filter" ref={hobbyFilter} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
        <summary aria-label="Filter hobbies">Hobbies<span>{data.selectedHobbies.length} selected</span><ChevronDown size={14} /></summary>
        <div className="hobby-filter-menu" role="group" aria-label="Hobbies">
          <div className="hobby-filter-actions"><button type="button" onClick={() => data.setSelectedHobbies([...hobbies])}>Select all</button><button type="button" onClick={() => data.setSelectedHobbies([])}>Clear</button><button type="button" onClick={() => data.setSelectedHobbies(null)}>My hobbies</button></div>
          <div className="hobby-filter-options">{hobbies.map(hobby => <label key={hobby}><input type="checkbox" checked={data.selectedHobbies.includes(hobby)} onChange={event => data.setSelectedHobbies(event.target.checked ? [...data.selectedHobbies, hobby] : data.selectedHobbies.filter(selected => selected !== hobby))} />{hobby}</label>)}</div>
        </div>
      </details><label className="distance-slider"><span>Distance <output>{data.radius} km</output></span><input aria-label="Search radius" aria-valuetext={`Within ${data.radius} kilometers`} type="range" min={1} max={100} step={1} value={data.radius} onChange={event => data.setRadius(Number(event.target.value))} /></label><button className="icon-button" title="Change your location" aria-label="Change your location" onClick={onProfile}><MapPin size={19} /></button></>}
    </section>
    <div className="group-results-bar">{mine ? <div className="group-tabs" role="group" aria-label="Membership filters">{[['all', 'All groups'], ['owner', 'Owned'], ['member', 'Joined'], ['pending', 'Pending']].map(([value, label]) => <button key={value} className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div> : <span><Compass size={15} />{visible.length} groups nearby</span>}
      {!mine && <label className="sort-label"><ArrowDownUp size={14} /><select aria-label="Sort groups" value={data.sort} onChange={event => data.setSort(event.target.value)}><option value="recommended">For your interests</option><option value="distance">Nearest first</option></select><ChevronDown size={12} /></label>}{data.loading && <LoaderCircle size={16} className="spin" />}</div>
    <div className={mine ? '' : 'discovery-results'}>
      <div className="discovery-list">{data.error ? <div className="empty-state" role="alert"><p>{data.error}</p><button className="button secondary" onClick={data.reload}>Try again</button></div> : !visible.length && !data.loading ? <div className="empty-state"><Users size={35} /><h2>{mine ? 'Your next circle starts here.' : 'No groups here yet.'}</h2><button className="button primary" onClick={onCreate}><Plus size={16} />Create a group</button></div> : <div className="group-grid" aria-busy={data.loading}>{visible.map(group => <GroupCard key={group.id} group={group} active={!mine && activeGroupId === group.id} onHoverChange={mine ? undefined : hovered => setHoveredGroupId(hovered ? group.id : null)} onFocusChange={mine ? undefined : focused => setFocusedGroupId(focused ? group.id : null)} />)}</div>}</div>
      {!mine && <section className="discovery-map-panel" aria-label="Nearby groups map"><Suspense fallback={<div className="discovery-map map-loading"><LoaderCircle className="spin" size={24} /></div>}><GroupDiscoveryMap groups={data.error ? [] : visible} current={current} activeGroupId={activeGroupId} /></Suspense></section>}
    </div>
  </div>
}
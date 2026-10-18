import { useState } from 'react'
import { groupImage } from '../../utils/groups'
import HobbyIcon from '../shared/HobbyIcon'

export default function GroupCover({ hobby, name }: { hobby: string; name: string }) {
  const [failedSource, setFailedSource] = useState('')
  const source = groupImage(hobby)
  return <div className={`group-cover ${failedSource === source ? 'cover-fallback' : ''}`}>
    {failedSource !== source ? <img src={source} alt={`${hobby} group: ${name}`} onError={() => setFailedSource(source)} /> : <HobbyIcon hobby={hobby} size={36} />}
    <span className="group-hobby"><HobbyIcon hobby={hobby} />{hobby}</span>
  </div>
}
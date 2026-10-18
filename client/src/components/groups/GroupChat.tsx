import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { LoaderCircle, MessageCircle, Send, Trash2 } from 'lucide-react'
import { ApiError, communityApi, type ChatMessage, type ChatPage, type HobbyGroup, type Profile } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import ConfirmDialog from '../shared/ConfirmDialog'

function mergeMessages(before: ChatMessage[], incoming: ChatMessage[]) {
  return [...new Map([...before, ...incoming].map(message => [message.id, message])).values()].sort((first, second) => first.id - second.id)
}

export default function GroupChat({ group, current }: { group: HobbyGroup; current: Profile }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<ChatMessage | null>(null)
  const feed = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const prependHeight = useRef<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cursor = 0
    let refreshing = false
    const refresh = async () => {
      if (refreshing) return
      refreshing = true
      try {
        if (cursor > 0) {
          for (;;) {
            const next = await communityApi<ChatPage>(`groups/${group.id}/messages?afterId=${cursor}`, { signal: controller.signal })
            if (controller.signal.aborted) return
            setMessages(previous => mergeMessages(previous, next.messages))
            cursor = next.messages[next.messages.length - 1]?.id ?? cursor
            if (!next.hasMore) break
          }
        }
        const latest = await communityApi<ChatPage>(`groups/${group.id}/messages`, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (cursor === 0) { setMessages(latest.messages); setHasOlder(latest.hasMore) }
        else setMessages(previous => mergeMessages(previous.filter(message => message.id < (latest.messages[0]?.id ?? 0)), latest.messages))
        cursor = latest.messages[latest.messages.length - 1]?.id ?? cursor
        setError('')
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) setMessages([])
        setError(error instanceof Error ? error.message : 'Unable to load chat.')
      } finally { refreshing = false; if (!controller.signal.aborted) setLoading(false) }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 5000)
    window.addEventListener('focus', refresh)
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [group.id])

  useLayoutEffect(() => {
    if (!feed.current) return
    if (prependHeight.current !== null) { feed.current.scrollTop += feed.current.scrollHeight - prependHeight.current; prependHeight.current = null }
    else if (following.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [messages])

  const older = async () => {
    if (loadingOlder || !messages.length) return
    setLoadingOlder(true)
    try {
      const result = await communityApi<ChatPage>(`groups/${group.id}/messages?beforeId=${messages[0].id}`)
      prependHeight.current = feed.current?.scrollHeight ?? null
      following.current = false
      setMessages(previous => mergeMessages(result.messages, previous))
      setHasOlder(result.hasMore)
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to load older messages.') }
    finally { setLoadingOlder(false) }
  }
  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const sent = await communityApi<ChatMessage>(`groups/${group.id}/messages`, { method: 'POST', body: JSON.stringify({ text }) })
      following.current = true
      setMessages(previous => mergeMessages(previous, [sent]))
      setText('')
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to send your message.') }
    finally { setBusy(false) }
  }
  const remove = async () => {
    if (!deleting || busy) return
    setBusy(true)
    try {
      await communityApi(`groups/${group.id}/messages/${deleting.id}`, { method: 'DELETE' })
      setMessages(previous => previous.filter(message => message.id !== deleting.id))
      setDeleting(null)
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to delete this message.'); setDeleting(null) }
    finally { setBusy(false) }
  }
  return <section className="group-chat" aria-label="Group chat">
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="chat-feed" role="log" aria-label="Group messages" ref={feed} onScroll={() => { if (feed.current) following.current = feed.current.scrollHeight - feed.current.scrollTop - feed.current.clientHeight < 80 }}>
      {hasOlder && <button className="text-button older-messages" disabled={loadingOlder} onClick={() => void older()}>{loadingOlder && <LoaderCircle size={14} className="spin" />}Load earlier messages</button>}
      {loading && <LoaderCircle className="spin" size={22} />}
      {!loading && !messages.length && <div className="empty-state"><MessageCircle size={30} /><h3>Be the first to say hello.</h3></div>}
      {messages.map(message => <article key={message.id} className={`chat-message ${message.author.id === current.id ? 'own-message' : ''}`}><Avatar profile={message.author} /><div className="message-content"><div className="message-byline"><strong>{message.author.name}</strong><time dateTime={message.createdAtUtc}>{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(message.createdAtUtc))}</time>{(message.author.id === current.id || group.membershipStatus === 'owner') && <button className="icon-button" title="Delete message" aria-label={`Delete message ${message.id}`} disabled={busy} onClick={() => setDeleting(message)}><Trash2 size={13} /></button>}</div><p>{message.text}</p></div></article>)}
    </div>
    <form className="chat-composer" onSubmit={event => void send(event)}><textarea aria-label="Message the group" placeholder="Message the group..." rows={2} maxLength={2000} value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} /><button className="button primary" title="Send message" aria-label="Send message" disabled={busy || !text.trim()}>{busy ? <LoaderCircle className="spin" size={18} /> : <Send size={18} />}</button></form>
    {deleting && <ConfirmDialog title="Delete this message?" message="This message will be removed from the group chat." busy={busy} onClose={() => setDeleting(null)} onConfirm={() => void remove()} />}
  </section>
}
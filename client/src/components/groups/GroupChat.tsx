import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import {
    ActionIcon,
    Alert,
    Box,
    Button,
    Center,
    Group,
    Loader,
    Stack,
    Text,
    Textarea,
    Title,
} from '@mantine/core'
import { MessageCircle, Send, Trash2 } from 'lucide-react'
import {
    ApiError,
    communityApi,
    type ChatMessage,
    type ChatPage,
    type HobbyGroup,
    type Profile,
} from '../../api/communityApi'
import { line } from '../../app/theme'
import Avatar from '../shared/Avatar'
import ConfirmDialog from '../shared/ConfirmDialog'

function mergeMessages(before: ChatMessage[], incoming: ChatMessage[]) {
    return [
        ...new Map([...before, ...incoming].map((message) => [message.id, message])).values(),
    ].sort((first, second) => first.id - second.id)
}

const GroupChat = ({ group, current }: { group: HobbyGroup; current: Profile }) => {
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
                        const next = await communityApi<ChatPage>(
                            `groups/${group.id}/messages?afterId=${cursor}`,
                            { signal: controller.signal },
                        )
                        if (controller.signal.aborted) return
                        setMessages((previous) => mergeMessages(previous, next.messages))
                        cursor = next.messages[next.messages.length - 1]?.id ?? cursor
                        if (!next.hasMore) break
                    }
                }
                const latest = await communityApi<ChatPage>(`groups/${group.id}/messages`, {
                    signal: controller.signal,
                })
                if (controller.signal.aborted) return
                if (cursor === 0) {
                    setMessages(latest.messages)
                    setHasOlder(latest.hasMore)
                } else
                    setMessages((previous) =>
                        mergeMessages(
                            previous.filter(
                                (message) => message.id < (latest.messages[0]?.id ?? 0),
                            ),
                            latest.messages,
                        ),
                    )
                cursor = latest.messages[latest.messages.length - 1]?.id ?? cursor
                setError('')
            } catch (error) {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && (error.status === 403 || error.status === 404))
                    setMessages([])
                setError(error instanceof Error ? error.message : 'Unable to load chat.')
            } finally {
                refreshing = false
                if (!controller.signal.aborted) setLoading(false)
            }
        }
        void refresh()
        const timer = setInterval(() => void refresh(), 5000)
        window.addEventListener('focus', refresh)
        return () => {
            controller.abort()
            clearInterval(timer)
            window.removeEventListener('focus', refresh)
        }
    }, [group.id])

    useLayoutEffect(() => {
        if (!feed.current) return
        if (prependHeight.current !== null) {
            feed.current.scrollTop += feed.current.scrollHeight - prependHeight.current
            prependHeight.current = null
        } else if (following.current) feed.current.scrollTop = feed.current.scrollHeight
    }, [messages])

    const older = async () => {
        if (loadingOlder || !messages.length) return
        setLoadingOlder(true)
        try {
            const result = await communityApi<ChatPage>(
                `groups/${group.id}/messages?beforeId=${messages[0].id}`,
            )
            prependHeight.current = feed.current?.scrollHeight ?? null
            following.current = false
            setMessages((previous) => mergeMessages(result.messages, previous))
            setHasOlder(result.hasMore)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to load older messages.')
        } finally {
            setLoadingOlder(false)
        }
    }
    const send = async (event: FormEvent) => {
        event.preventDefault()
        if (!text.trim() || busy) return
        setBusy(true)
        setError('')
        try {
            const sent = await communityApi<ChatMessage>(`groups/${group.id}/messages`, {
                method: 'POST',
                body: JSON.stringify({ text }),
            })
            following.current = true
            setMessages((previous) => mergeMessages(previous, [sent]))
            setText('')
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to send your message.')
        } finally {
            setBusy(false)
        }
    }
    const remove = async () => {
        if (!deleting || busy) return
        setBusy(true)
        try {
            await communityApi(`groups/${group.id}/messages/${deleting.id}`, { method: 'DELETE' })
            setMessages((previous) => previous.filter((message) => message.id !== deleting.id))
            setDeleting(null)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to delete this message.')
            setDeleting(null)
        } finally {
            setBusy(false)
        }
    }
    return (
        <Stack component="section" aria-label="Group chat" gap={0} pt={16} miw={0}>
            {error && <Alert color="red">{error}</Alert>}
            <Stack
                ref={feed}
                role="log"
                aria-label="Group messages"
                h={{ base: 390, xs: 430 }}
                gap={19}
                px={4}
                pt={15}
                pb={20}
                style={{ overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'thin' }}
                onScroll={() => {
                    if (feed.current)
                        following.current =
                            feed.current.scrollHeight -
                                feed.current.scrollTop -
                                feed.current.clientHeight <
                            80
                }}
            >
                {hasOlder && (
                    <Button
                        variant="subtle"
                        size="compact-sm"
                        style={{ alignSelf: 'center' }}
                        loading={loadingOlder}
                        onClick={() => void older()}
                    >
                        Load earlier messages
                    </Button>
                )}
                {loading && (
                    <Center>
                        <Loader size="sm" />
                    </Center>
                )}
                {!loading && !messages.length && (
                    <Stack align="center" gap={16} py={55} c="dimmed">
                        <MessageCircle size={30} />
                        <Title order={3} fz={17} c="var(--mantine-color-text)">
                            Be the first to say hello.
                        </Title>
                    </Stack>
                )}
                {messages.map((message) => {
                    const own = message.author.id === current.id
                    return (
                        <Group
                            component="article"
                            key={message.id}
                            gap={11}
                            wrap="nowrap"
                            align="flex-start"
                            miw={0}
                        >
                            <Avatar profile={message.author} size={32} />
                            <Box
                                flex={1}
                                miw={0}
                                pl={own ? 10 : 0}
                                style={own ? { borderLeft: '2px solid #d1e4d7' } : undefined}
                            >
                                <Group gap={8} mih={22}>
                                    <Text fz={12} fw={700}>
                                        {message.author.name}
                                    </Text>
                                    <Text
                                        component="time"
                                        fz={9}
                                        c="dimmed"
                                        dateTime={message.createdAtUtc}
                                    >
                                        {new Intl.DateTimeFormat(undefined, {
                                            month: 'short',
                                            day: 'numeric',
                                            hour: 'numeric',
                                            minute: '2-digit',
                                        }).format(new Date(message.createdAtUtc))}
                                    </Text>
                                    {(own || group.membershipStatus === 'owner') && (
                                        <ActionIcon
                                            ml="auto"
                                            size="sm"
                                            variant="subtle"
                                            color="gray"
                                            title="Delete message"
                                            aria-label={`Delete message ${message.id}`}
                                            disabled={busy}
                                            onClick={() => setDeleting(message)}
                                        >
                                            <Trash2 size={13} />
                                        </ActionIcon>
                                    )}
                                </Group>
                                <Text
                                    fz={13}
                                    lh={1.75}
                                    mt={3}
                                    c="dimmed"
                                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                                >
                                    {message.text}
                                </Text>
                            </Box>
                        </Group>
                    )
                })}
            </Stack>
            <Group
                component="form"
                gap={12}
                align="flex-end"
                wrap="nowrap"
                pt={18}
                style={{ borderTop: `1px solid ${line}` }}
                onSubmit={(event) => void send(event)}
            >
                <Textarea
                    flex={1}
                    miw={0}
                    aria-label="Message the group"
                    placeholder="Message the group..."
                    autosize
                    minRows={2}
                    maxRows={6}
                    maxLength={2000}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                        if (
                            event.key === 'Enter' &&
                            !event.shiftKey &&
                            !event.nativeEvent.isComposing
                        ) {
                            event.preventDefault()
                            event.currentTarget.form?.requestSubmit()
                        }
                    }}
                />
                <ActionIcon
                    type="submit"
                    size={42}
                    title="Send message"
                    aria-label="Send message"
                    loading={busy}
                    disabled={!text.trim()}
                >
                    <Send size={18} />
                </ActionIcon>
            </Group>
            {deleting && (
                <ConfirmDialog
                    title="Delete this message?"
                    message="This message will be removed from the group chat."
                    busy={busy}
                    onClose={() => setDeleting(null)}
                    onConfirm={() => void remove()}
                />
            )}
        </Stack>
    )
}

export default GroupChat

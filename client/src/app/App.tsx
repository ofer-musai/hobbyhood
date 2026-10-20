import { Alert, Button, Center, Loader, Stack } from '@mantine/core'
import useSession from '../hooks/useSession'
import AuthPage from '../pages/AuthPage'
import Brand from '../components/shared/Brand'
import CommunityWorkspace from './CommunityWorkspace'
import AccountActionPage from '../pages/AccountActionPage'

const App = () => {
    const session = useSession()
    const query = new URLSearchParams(window.location.search)
    const accountAction = query.get('accountAction')
    if (accountAction === 'verify' || accountAction === 'reset')
        return (
            <AccountActionPage
                action={accountAction}
                email={query.get('email') ?? ''}
                token={query.get('token') ?? ''}
            />
        )
    if (session.initializing)
        return (
            <Center mih="70dvh">
                <Stack align="center" gap={35}>
                    <Brand />
                    <Loader size="sm" />
                </Stack>
            </Center>
        )
    if (!session.current)
        return (
            <>
                {session.error && (
                    <Alert color="orange" radius={0} styles={{ message: { textAlign: 'center' } }}>
                        {session.error}
                        <Button variant="subtle" size="compact-xs" ml="sm" onClick={() => location.reload()}>
                            Retry
                        </Button>
                    </Alert>
                )}
                <AuthPage onLogin={session.login} />
            </>
        )
    return (
        <CommunityWorkspace
            key={session.current.id}
            current={session.current}
            hobbies={session.hobbies}
            onSessionChange={session.setCurrent}
        />
    )
}

export default App

import { Alert, Button, Center, Loader, Stack } from '@mantine/core'
import useSession from '../hooks/useSession'
import AuthPage from '../pages/AuthPage'
import Brand from '../components/shared/Brand'
import CommunityWorkspace from './CommunityWorkspace'

const App = () => {
    const session = useSession()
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
                        <Button
                            variant="subtle"
                            size="compact-xs"
                            ml="sm"
                            onClick={() => location.reload()}
                        >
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

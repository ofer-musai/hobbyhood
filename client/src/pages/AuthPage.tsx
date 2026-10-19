import { useState, type FormEvent } from 'react'
import {
    Alert,
    Box,
    Button,
    Divider,
    Group,
    Image,
    Overlay,
    PasswordInput,
    SimpleGrid,
    Stack,
    Tabs,
    Text,
    TextInput,
    Title,
} from '@mantine/core'
import { ArrowRight, Compass, Heart, MapPin } from 'lucide-react'
import { communityApi, emptyProfile, type Profile, type ProfileInput } from '../api/communityApi'
import ProfileForm from '../components/profile/ProfileForm'
import Brand from '../components/shared/Brand'
import Eyebrow from '../components/shared/Eyebrow'
import IconText from '../components/shared/IconText'

const AuthPage = ({ onLogin }: { onLogin: (profile: Profile) => void }) => {
    const [register, setRegister] = useState(false)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [profile, setProfile] = useState<ProfileInput>({
        ...emptyProfile,
        hobbies: [...emptyProfile.hobbies],
    })
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const submit = async (event?: FormEvent, demo = false) => {
        event?.preventDefault()
        setBusy(true)
        setError('')
        try {
            onLogin(
                await communityApi<Profile>(demo ? 'demo' : register ? 'register' : 'login', {
                    method: 'POST',
                    body: JSON.stringify({ ...profile, email, password }),
                }),
            )
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to sign in.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={0} mih="100dvh" bg="white">
            <Box
                component="section"
                pos="relative"
                mih="100dvh"
                bg="#607860"
                c="white"
                visibleFrom="xs"
                style={{ overflow: 'hidden' }}
            >
                <Image
                    src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1800&q=85"
                    alt="Friends enjoying an afternoon outside together"
                    pos="absolute"
                    inset={0}
                    h="100%"
                    w="100%"
                    fit="cover"
                    style={{ objectPosition: '48% 50%' }}
                />
                <Overlay
                    gradient="linear-gradient(180deg, #16291a42 0%, transparent 35%, #142719b8 100%)"
                    opacity={1}
                    zIndex={0}
                />
                <Box pos="absolute" top={42} left={45} style={{ zIndex: 1 }}>
                    <Brand inverted size={28} />
                </Box>
                <Stack
                    pos="absolute"
                    bottom={130}
                    left={{ base: 28, md: 55 }}
                    right={30}
                    gap={18}
                    style={{ zIndex: 1 }}
                >
                    <Eyebrow c="#e2ead2">GOOD DAYS. GREAT COMPANY.</Eyebrow>
                    <Title order={1} fz={{ base: 34, md: 40, lg: 48 }} fw={650} lh={1.25} maw={500}>
                        Life's better
                        <br />
                        in good company.
                    </Title>
                    <IconText icon={MapPin} size={15} fz={11} c="#e2e8d9">
                        Somewhere close to home
                    </IconText>
                </Stack>
                <Text
                    pos="absolute"
                    bottom={38}
                    left={55}
                    fz={10}
                    c="#e7eadb"
                    style={{ zIndex: 1 }}
                >
                    A little more offline. A lot more together.
                </Text>
            </Box>
            <Box
                component="main"
                pos="relative"
                display="flex"
                px={{ base: 24, sm: 40 }}
                pt={{ base: 110, xs: 65 }}
                pb={80}
                style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'linear-gradient(145deg, #fff 60%, #edf3f6)',
                }}
            >
                <Box pos="absolute" top={30} left={28} hiddenFrom="xs">
                    <Brand size={21} />
                </Box>
                <Box w={400} maw="100%" py={register ? 15 : 0}>
                    <Eyebrow>YOUR NEXT GROUP IS CLOSE BY</Eyebrow>
                    <Title order={2} fz={register ? 27 : 31} fw={750} lh={1.35} mt={17} mb={12}>
                        {register ? 'Make yourself at home.' : 'Welcome to the neighborhood.'}
                    </Title>
                    <Text fz="sm" c="dimmed">
                        {register
                            ? 'Make room for something you love.'
                            : 'Good to have you here. Come on in.'}
                    </Text>
                    <Tabs
                        value={register ? 'register' : 'login'}
                        onChange={(value) => {
                            setRegister(value === 'register')
                            setError('')
                        }}
                        my={register ? 20 : 28}
                    >
                        <Tabs.List>
                            <Tabs.Tab value="login">Log in</Tabs.Tab>
                            <Tabs.Tab value="register">Create an account</Tabs.Tab>
                        </Tabs.List>
                    </Tabs>
                    <form onSubmit={(event) => void submit(event)}>
                        <Stack gap={register ? 13 : 18}>
                            {register && <ProfileForm value={profile} onChange={setProfile} />}
                            <TextInput
                                label="Email address"
                                size="md"
                                type="email"
                                autoComplete="email"
                                placeholder="you@example.com"
                                required
                                maxLength={254}
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                            />
                            <PasswordInput
                                label="Password"
                                size="md"
                                autoComplete={register ? 'new-password' : 'current-password'}
                                placeholder={register ? 'At least 10 characters' : 'Your password'}
                                required
                                minLength={register ? 10 : 1}
                                maxLength={128}
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                            />
                            {error && <Alert color="red">{error}</Alert>}
                            <Button
                                type="submit"
                                size="md"
                                mt={6}
                                fullWidth
                                justify="space-between"
                                loading={busy}
                                disabled={register && !profile.hobbies.length}
                                rightSection={<ArrowRight size={18} />}
                            >
                                {register ? 'Create account' : 'Log in'}
                            </Button>
                        </Stack>
                    </form>
                    {import.meta.env.DEV && (
                        <>
                            <Divider my={23} label="or take a look around" labelPosition="center" />
                            <Button
                                variant="light"
                                color="blue"
                                size="md"
                                fullWidth
                                justify="space-between"
                                disabled={busy}
                                leftSection={<Compass size={18} />}
                                rightSection={<ArrowRight size={17} />}
                                onClick={() => void submit(undefined, true)}
                            >
                                Explore the demo
                            </Button>
                        </>
                    )}
                    <Group justify="center" gap={6} mt={27} fz="xs" c="dimmed">
                        <Heart size={14} />
                        Good company, close to home.
                    </Group>
                </Box>
                <Group
                    component="footer"
                    pos="absolute"
                    bottom={25}
                    left={{ base: 24, sm: 35 }}
                    right={{ base: 24, sm: 35 }}
                    justify="space-between"
                    gap={12}
                    fz={11}
                    c="dimmed"
                >
                    hobbyhood &copy; {new Date().getFullYear()}
                    <span>A little closer, together.</span>
                </Group>
            </Box>
        </SimpleGrid>
    )
}

export default AuthPage

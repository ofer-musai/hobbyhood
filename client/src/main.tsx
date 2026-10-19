import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import '@mantine/core/styles.css'
import App from './app/App.tsx'
import { theme } from './app/theme'

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <MantineProvider theme={theme} forceColorScheme="light">
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </MantineProvider>
    </StrictMode>,
)

import { createTheme, Modal } from '@mantine/core'

export const accent = '#365f8c'
export const line = '#dce3e4'

export const theme = createTheme({
    primaryColor: 'forest',
    primaryShade: 7,
    colors: {
        forest: [
            '#e8f2ec',
            '#d3e6da',
            '#a8cdb7',
            '#7ab392',
            '#559e74',
            '#3d8f62',
            '#2f7f5a',
            '#216c53',
            '#174e3d',
            '#0d3a2b',
        ],
    },
    black: '#24352f',
    fontFamily: "'DM Sans', sans-serif",
    headings: { fontFamily: "'Manrope', sans-serif", fontWeight: '800' },
    defaultRadius: 'md',
    respectReducedMotion: true,
    components: {
        Modal: Modal.extend({
            defaultProps: {
                centered: true,
                size: 495,
                overlayProps: { backgroundOpacity: 0.4, blur: 3 },
            },
            styles: {
                title: { fontFamily: "'Manrope', sans-serif", fontWeight: 800, fontSize: 21 },
            },
        }),
    },
})

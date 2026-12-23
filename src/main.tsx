import React from 'react'
import ReactDOM from 'react-dom/client'
import { ThemeProvider, CssBaseline } from '@mui/material'
import { SnackbarProvider } from 'notistack'
import App from './App'
import { theme } from './theme/theme'
import { Message } from './components/controls/Message'

import './index.css'
import { installUsageTracking } from './usage'

installUsageTracking()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SnackbarProvider
        maxSnack={4}
        Components={{ default: Message, info: Message, success: Message, warning: Message, error: Message }}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <App />
      </SnackbarProvider>
    </ThemeProvider>
  </React.StrictMode>,
)

postMessage({ payload: 'removeLoading' }, '*')

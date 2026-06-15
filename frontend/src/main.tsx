import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthContext'
import { BetslipProvider } from './betslip/BetslipContext'
import { PreferredBookmakerProvider } from './prefs/BookmakerContext'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PreferredBookmakerProvider>
          <BetslipProvider>
            <App />
          </BetslipProvider>
        </PreferredBookmakerProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)

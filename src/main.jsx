import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'
import './styles/tokens.css'
import App from './App.jsx'
import './styles/consistency.css'
import { installCheckboxCells } from './utils/checkboxCells'

installCheckboxCells()

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </QueryClientProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

// Broken-image fallback for the whole admin panel (e.g. the retired listing photo host).
// `error` does not bubble, so listen in the capture phase and swap in a neutral placeholder once.
const PH_HOUSE = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F4F5F7"/><g fill="none" stroke="#98A2B3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M16 31 32 18l16 13"/><path d="M20 28v18h24V28"/><path d="M28 46V35h8v11"/></g></svg>')
const PH_USER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F4F5F7"/><g fill="none" stroke="#98A2B3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="25" r="8"/><path d="M16 50c1.5-9 8-14 16-14s14.5 5 16 14"/></g></svg>')
window.addEventListener('error', (e) => {
  const el = e.target
  if (!el || el.tagName !== 'IMG' || el.dataset.fallback) return
  el.dataset.fallback = '1'
  el.src = /avatar|profile|user/i.test(el.className || '') ? PH_USER : PH_HOUSE
}, true)

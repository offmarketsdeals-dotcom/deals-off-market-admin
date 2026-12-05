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
const PH_HOUSE = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F3F4F6"/><path d="M14 32 32 17l18 15v17H38V38H26v11H14z" fill="#CBD0D8"/></svg>')
const PH_USER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F3F4F6"/><circle cx="32" cy="25" r="10" fill="#CBD0D8"/><path d="M12 54c2-11 10-17 20-17s18 6 20 17z" fill="#CBD0D8"/></svg>')
window.addEventListener('error', (e) => {
  const el = e.target
  if (!el || el.tagName !== 'IMG' || el.dataset.fallback) return
  el.dataset.fallback = '1'
  el.src = /avatar|profile|user/i.test(el.className || '') ? PH_USER : PH_HOUSE
}, true)

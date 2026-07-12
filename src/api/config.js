const LIVE_API = 'https://deals-off-market-backend.vercel.app'
const LOCAL_API = 'http://localhost:3000'

const stripTrailingSlash = (url) => (url || '').replace(/\/+$/, '')

// Priority:
// 1. VITE_API_URL from .env / .env.local / mode files
// 2. Production build → live Vercel API
// 3. Local Vite → localhost backend
const DEFAULT_API = import.meta.env.PROD ? LIVE_API : LOCAL_API

export default {
  baseurl: stripTrailingSlash(import.meta.env.VITE_API_URL || DEFAULT_API),
  weburl: stripTrailingSlash(import.meta.env.VITE_WEB_URL || 'https://dealsoffmarket.com'),
  isLive: stripTrailingSlash(import.meta.env.VITE_API_URL || DEFAULT_API) === LIVE_API,
}

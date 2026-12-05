// Production user site + admin must share this API (same Mongo DB).
const LIVE_API = 'https://deals-off-market-backend.vercel.app'
const LOCAL_API = 'http://localhost:3000'

const stripTrailingSlash = (url) => (url || '').replace(/\/+$/, '')

// Prefer explicit env override, otherwise:
// - Vite production build → live Vercel API
// - Vite dev → localhost (override with VITE_API_URL or `npm run dev:live`)
const DEFAULT_API = import.meta.env.PROD ? LIVE_API : LOCAL_API

const WEB_FALLBACK = 'https://deals-off-market-inky.vercel.app'

// The user-facing site URL. If VITE_WEB_URL is missing or mistakenly points at the
// API host (which made "Login as User" open the backend), use the website instead.
const resolveWebUrl = () => {
  const web = stripTrailingSlash(import.meta.env.VITE_WEB_URL || '')
  const api = stripTrailingSlash(import.meta.env.VITE_API_URL || DEFAULT_API)
  if (!web || web === api || web.includes('deals-off-market-backend')) return WEB_FALLBACK
  return web
}

export default {
  baseurl: stripTrailingSlash(import.meta.env.VITE_API_URL || DEFAULT_API),
  weburl: resolveWebUrl(),
  liveApi: LIVE_API,
  localApi: LOCAL_API,
}

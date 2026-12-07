// Production user site + admin must share this API (same Mongo DB).
// Note: deals-off-market-backend.vercel.app is a separate/stale deploy.
const LIVE_API = 'https://api.offmarketsdeals.com'
const LOCAL_API = 'http://localhost:3000'

const stripTrailingSlash = (url) => (url || '').replace(/\/+$/, '')

// Prefer explicit env override, otherwise:
// - Vite production build → live Vercel API
// - Vite dev → localhost (override with VITE_API_URL or `npm run dev:live`)
const DEFAULT_API = import.meta.env.PROD ? LIVE_API : LOCAL_API

export default {
  baseurl: stripTrailingSlash(import.meta.env.VITE_API_URL || DEFAULT_API),
  weburl: stripTrailingSlash(import.meta.env.VITE_WEB_URL || 'https://dealsoffmarket.com'),
  liveApi: LIVE_API,
  localApi: LOCAL_API,
}

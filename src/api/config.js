// Production is pinned to the working live API.
// deals-off-market-backend.vercel.app currently returns 500 on /auth/login,
// so do not point the admin at it until that backend is fixed.
//
// Local `npm run dev` → localhost. Production / Vercel builds → brain API.
export default {
  baseurl: import.meta.env.DEV
    ? 'http://localhost:3000'
    : 'https://brain.dealsoffmarket.com',
  weburl: 'https://dealsoffmarket.com',
}

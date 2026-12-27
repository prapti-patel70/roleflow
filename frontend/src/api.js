// Base URL for the Roleflow backend.
// The production build is served by Vercel, so the browser calls this same site
// at /api. Vercel forwards /api to the Render backend. That keeps the browser
// off the Render origin, so the live CORS block does not apply.
// Local development still calls the local backend.
export const API_URL = import.meta.env.PROD
  ? '/api'
  : (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000')

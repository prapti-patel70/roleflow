// Base URL for the Roleflow backend. Set VITE_API_URL in production (Vercel);
// the fallback keeps local development working with no .env file.
// Note: Vite inlines this at build time, so changing it requires a rebuild.
export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

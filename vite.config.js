import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { storefrontSeo } from './scripts/storefront-seo.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = new URL(env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5001')
  if (target.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.username || target.password) {
    throw new Error('The local API proxy must point to a loopback HTTP address.')
  }
  const proxy = { '/api/v1': { target: target.origin, changeOrigin: true } }
  return {
    plugins: [react(), tailwindcss(), storefrontSeo()],
    define: { __VERCEL_TELEMETRY__: JSON.stringify(process.env.VERCEL === '1') },
    server: { proxy },
    preview: { proxy },
  }
})

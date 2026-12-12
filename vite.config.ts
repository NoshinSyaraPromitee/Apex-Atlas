import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/** During `npm run dev`, answer /api/news with the same code Vercel runs (api/news.ts). */
function devApi(): Plugin {
  return {
    name: 'apex-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/news', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/news.ts')
          const r: Response = await mod.GET(new Request(`http://localhost/api/news${(req.url ?? '/').slice(1)}`))
          res.statusCode = r.status
          r.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await r.text())
        } catch {
          res.statusCode = 200
          res.setHeader('content-type', 'application/json')
          res.end('{"news":[]}')
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // the news key (NEWS_API_KEY in .env) is only read on the server, never sent to the game in the browser
  const env = loadEnv(mode, process.cwd(), '')
  if (env.NEWS_API_KEY) process.env.NEWS_API_KEY = env.NEWS_API_KEY

  return {
    build: { chunkSizeWarningLimit: 900 },
    plugins: [
      react(),
      tailwindcss(),
      devApi(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png', 'data/f1-circuits.geojson'],
        manifest: {
          name: 'Apex Atlas',
          short_name: 'Apex Atlas',
          description: 'Geography quiz races on real circuits',
          theme_color: '#D2421C',
          background_color: '#D6CAB2',
          display: 'standalone',
          orientation: 'portrait',
          id: '/',
          start_url: '/',
          scope: '/',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // the news comes fresh from the server, never from the app's saved copy of the site
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              // flags from the game's own site: kept on the phone after the first time, so they show at once (even offline)
              urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/flags/'),
              handler: 'CacheFirst',
              options: { cacheName: 'apex-flags', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 } },
            },
            {
              // the Cloudinary copies (flag backups, car photos, posters), the same way
              urlPattern: ({ url }) => url.origin === 'https://res.cloudinary.com',
              handler: 'CacheFirst',
              options: { cacheName: 'apex-cloudinary', expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } },
            },
          ],
        },
      }),
    ],
  }
})
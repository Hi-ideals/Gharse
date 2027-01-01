import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').API_TARGET || 'http://localhost:5000';
  // The browser always talks to one origin, here and behind Nginx, so cookies just work.
  const proxy = {
    '/api': target,
    '/uploads': target,
    '/socket.io': { target, ws: true },
  };

  return {
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        // Lets Chrome offer "Install app" while running `npm run dev` too, not only on a build.
        devOptions: { enabled: true, navigateFallbackAllowlist: [/^\/$/] },
        includeAssets: ['apple-touch-icon.png'],
        // The backend serves it (/api/v1/brand/manifest.webmanifest), so the app icon follows the
        // logo the admin uploads. index.html links to it.
        manifest: false,
        workbox: {
          // Shows phone notifications and opens the right page when one is tapped.
          importScripts: ['/push-sw.js'],
          globPatterns: ['**/*.{js,css,html,svg,webp,woff2}'],
          // Only needed for Hindi text, so the browser fetches them if it meets some.
          globIgnores: ['**/*devanagari*'],
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/socket\.io\//],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'food-photos',
                expiration: { maxEntries: 200, maxAgeSeconds: 30 * 86_400 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Public pages only. Orders and account data are never kept on the device.
              urlPattern: ({ url }) => /^\/api\/v1\/(home$|listings|sellers\/(?!me))/.test(url.pathname),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'food-listings',
                networkTimeoutSeconds: 5,
                expiration: { maxEntries: 60, maxAgeSeconds: 86_400 },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
        },
      }),
    ],
  };
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const CUBIO_APP_VERSION = '7.0.0';
const CUBIO_BUILD_ID = `${CUBIO_APP_VERSION}-${Date.now().toString(36)}`;

function versionManifestPlugin() {
  const payload = JSON.stringify({
    version: CUBIO_APP_VERSION,
    buildId: CUBIO_BUILD_ID,
    builtAt: new Date().toISOString(),
  });
  return {
    name: 'cubio-version-manifest',
    configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = String(req.url || '').split('?')[0];
        if (cleanUrl === '/version.json') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.end(payload);
          return;
        }
        next();
      });
    },
    generateBundle(this: { emitFile: (file: { type: 'asset'; fileName: string; source: string }) => void }) {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      });
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __CUBIO_APP_VERSION__: JSON.stringify(CUBIO_APP_VERSION),
      __CUBIO_BUILD_ID__: JSON.stringify(CUBIO_BUILD_ID),
    },
    plugins: [
      versionManifestPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        devOptions: {
          enabled: true,
          type: 'module',
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/ws\//, /^\/downloads\//, /^\/NOVAID$/, /^\/auth\//, /^\/version\.json$/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          runtimeCaching: [
            {
              urlPattern: ({request}) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'levelcraft-images',
                expiration: {maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30},
              },
            },
          ],
        },
        manifest: {
          id: '/',
          name: 'Cubio',
          short_name: 'Cubio',
          description:
            'Create, test, beat, and publish platformer maps with a custom square avatar, rich map editor, and multiplayer.',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

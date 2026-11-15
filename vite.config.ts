import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Cloudflare Web Analytics (cookieless) — only when a token is configured.
function analytics(token?: string): Plugin {
  return {
    name: 'cf-analytics',
    transformIndexHtml: () =>
      token
        ? [{
            tag: 'script',
            attrs: { defer: true, src: 'https://static.cloudflareinsights.com/beacon.min.js', 'data-cf-beacon': JSON.stringify({ token }) },
            injectTo: 'body',
          }]
        : [],
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    analytics(loadEnv(mode, process.cwd(), 'VITE_').VITE_CF_BEACON_TOKEN),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      manifest: false, // public/manifest.webmanifest
      injectManifest: {
        // Only the app shell is precached; engine code is cached on first use
        // (src/sw.ts) and WebAssembly engines by src/core/assets.ts.
        globPatterns: ['index.html', 'assets/index-*.{js,css}', '*.{svg,ico,webmanifest}', 'icons/*.{svg,png}'],
        globIgnores: ['vendor/**'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      'pandoc-wasm-core': fileURLToPath(new URL('./node_modules/pandoc-wasm/src/core.js', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util', '@imagemagick/magick-wasm', 'libarchive.js'],
  },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));

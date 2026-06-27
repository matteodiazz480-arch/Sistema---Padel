import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Padel Turnos',
        short_name: 'Padel',
        description: 'Sistema de reservas para canchas de pádel',
        theme_color: '#0071e3',
        background_color: '#f5f5f7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // Cachea assets estáticos
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // No cachea llamadas a Supabase
        navigateFallbackDenylist: [/^\/api/, /^\/rest/],
      },
    }),
  ],
  build: {
    // Alerta solo en chunks > 800kb
    chunkSizeWarningLimit: 800,
    // Source maps desactivados en producción
    sourcemap: false,
  },
  // Variables de entorno expuestas al cliente (solo las prefijadas con VITE_)
  envPrefix: 'VITE_',
});

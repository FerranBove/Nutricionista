import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      // La versión nueva espera a que la persona la acepte (ver AvisoVersion.vue)
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      // Solo archivos de la web: nunca respuestas de Supabase
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        name: 'NutricionistaApp',
        short_name: 'Nutricionista',
        lang: 'ca',
        start_url: '/',
        display: 'standalone',
        background_color: '#F6F5F9',
        theme_color: '#5B2A6F',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ],
  test: {
    include: ['src/**/*.test.js', 'tests/**/*.test.js'],
    // Zona con cambio de hora, para que los tests de fechas lo cubran
    env: { TZ: 'Europe/Madrid' }
  }
});

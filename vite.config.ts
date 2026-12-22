import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // Silence the default 500 kB warning — the app is intentionally large
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Split vendor code from app code for better caching
        manualChunks: {
          'react-vendor':  ['react', 'react-dom', 'react-router-dom'],
          'lucide':        ['lucide-react'],
        },
      },
    },
  },
})

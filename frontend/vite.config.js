import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Proxy all /api and /socket.io calls to the backend
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  // Pre-bundle these dependencies to avoid slow cold starts
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'axios',
      'socket.io-client',
      'recharts',
      'lucide-react',
    ],
  },
  // Suppress the CJS deprecation warning
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          charts: ['recharts'],
          icons:  ['lucide-react'],
        },
      },
    },
  },
})

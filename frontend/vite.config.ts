import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Main chunk is ~505 kB (React + supabase-js); Recharts is already split out lazily.
  build: { chunkSizeWarningLimit: 600 },
})

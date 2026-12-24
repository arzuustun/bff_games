import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// base './' sayesinde dist klasörü her adrese yüklenebilir.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 900 } })

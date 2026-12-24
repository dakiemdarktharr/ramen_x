import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ plugins: [react()], base: './', build: { assetsInlineLimit: 1e8, cssCodeSplit: false, target: 'es2022', chunkSizeWarningLimit: 4000, rolldownOptions: { output: { codeSplitting: false } } }, server: { port: 5195, strictPort: true, watch: { ignored: ['**/shots/**'] } } })

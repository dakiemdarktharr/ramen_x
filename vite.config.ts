import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// The host sends these with every page. The preview server sends them too, so that the browser walk uses the site under the same rules.
const host: { headers: { source: string; headers: { key: string; value: string }[] }[] } = JSON.parse(readFileSync('vercel.json', 'utf8')), headers = Object.fromEntries(host.headers.find(h => h.source === '/(.*)')!.headers.map(h => [h.key, h.value]))
/** `--mode single` puts everything in one script and one style sheet, for tools/single-file.mjs. */
export default defineConfig(({ mode }) => ({
  plugins: [react()], base: './',
  build: { target: 'es2022', cssCodeSplit: false, chunkSizeWarningLimit: 4000, modulePreload: { polyfill: false }, ...(mode === 'single' ? { outDir: 'dist-single', assetsInlineLimit: 1e8, rolldownOptions: { output: { codeSplitting: false } } } : { assetsInlineLimit: 0 }) },
  server: { port: 5195, strictPort: true, watch: { ignored: ['**/shots/**'] } }, preview: { headers },
}))

import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Cross-origin isolation lets the ONNX runtime use several threads. It must hold in development
// too, or scans there run single-threaded and every speed measurement is wrong.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

// `vite preview` serves the production build with the same headers as the live site.
const live = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[]
}
const liveHeaders = Object.fromEntries(live.headers[0].headers.map((h) => [h.key, h.value]))

export default defineConfig({
  plugins: [react()],
  server: { headers: isolation },
  preview: { headers: liveHeaders },
  worker: { format: 'es' },
})

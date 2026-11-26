import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Hasil build masuk ke ../public (disajikan server.js) dan IKUT di-commit,
// jadi VPS tidak perlu build. Folder itu murni hasil build — isi statis
// lain (logo, ikon) taruh di frontend/public/ — sehingga aman dikosongkan
// setiap build.
const OUT_DIR = path.resolve(__dirname, '../public')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
  },
  server: {
    // URL API relatif (lihat services/ApiTU.js), jadi saat `npm run dev`
    // panggilan /api/kwitansi diteruskan ke server lain. Bawaan: VPS :8005
    // (data asli). VITE_PROXY_TARGET=http://localhost:3999 meneruskan ke
    // server pengembangan di laptop (npm run dev:administrasi).
    proxy: {
      '/api/kwitansi': {
        target: process.env.VITE_PROXY_TARGET || 'http://192.168.221.44:8005',
        changeOrigin: true,
      },
    },
  },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://umami.twz00.dev https://www.googletagmanager.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net wss://*.firebaseio.com https://umami.twz00.dev https://api.stripe.com; frame-src https://js.stripe.com; worker-src blob:;"

const cspPlugin = () => ({
  name: 'inject-csp',
  transformIndexHtml: (html, ctx) => ctx.server ? html : html.replace(
    '<meta charset="UTF-8" />',
    `<meta charset="UTF-8" />\n  <meta http-equiv="Content-Security-Policy" content="${CSP}">`
  )
})

export default defineConfig({
  plugins: [react(), cspPlugin()],
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          mui: ['@mui/material', '@mui/icons-material'],
          router: ['react-router-dom'],
        }
      }
    }
  }
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { rtmpRelayPlugin } from './stream-relay.js'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/wonderBroadcast/' : '/',
  plugins: [
    react(),
    rtmpRelayPlugin(),
    {
      name: 'search-console-verification',
      apply: 'build',
      transformIndexHtml() {
        const content = process.env.GOOGLE_SITE_VERIFICATION?.trim()
        if (!content) return []
        if (!/^[\w-]+$/.test(content)) {
          throw new Error('Set GOOGLE_SITE_VERIFICATION to the verification content value only.')
        }
        return [{ tag: 'meta', attrs: { name: 'google-site-verification', content }, injectTo: 'head' }]
      },
    },
  ],
}))

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { rtmpRelayPlugin } from './stream-relay.js'

export default defineConfig({
  plugins: [react(), rtmpRelayPlugin()],
})

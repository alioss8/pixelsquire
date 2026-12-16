import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))

// Sprite ve sahnelerin tek kaynağı apps/web/public/sprites: build/dev sırasında buraya kopyalanır
// (public/sprites git'e girmez).
const ASSETS = ['idle', 'walking', 'happy', 'sad', 'talking', 'scene-camp', 'scene-castle', 'scene-forest']

function copyWebAssets(): Plugin {
  return {
    name: 'copy-web-assets',
    buildStart() {
      const from = resolve(root, '../web/public/sprites')
      const to = resolve(root, 'public/sprites')
      mkdirSync(to, { recursive: true })
      for (const name of ASSETS) copyFileSync(resolve(from, `${name}.png`), resolve(to, `${name}.png`))
    },
  }
}

export default defineConfig({
  plugins: [copyWebAssets(), react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } },
})

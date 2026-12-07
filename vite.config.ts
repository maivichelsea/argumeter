import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

/**
 * GitHub Pages no sabe de rutas de la app (/horario, /empezar): si recargas ahí responde 404.html.
 * Copiamos index.html como 404.html para que la app cargue igual y el router resuelva la ruta.
 */
const spaFallback = (): Plugin => ({
  name: 'spa-fallback-404',
  apply: 'build',
  closeBundle() {
    const out = resolve('dist')
    copyFileSync(resolve(out, 'index.html'), resolve(out, '404.html'))
  },
})

export default defineConfig({
  // En GitHub Pages la app vive en /<nombre-del-repo>/; el workflow pasa BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), spaFallback()],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
})

import { defineConfig } from 'vite'

const proxy = { '/api': process.env.API_TARGET ?? 'http://localhost:3000' }

export default defineConfig({ server: { proxy }, preview: { proxy } })

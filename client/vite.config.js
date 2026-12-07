import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const apiProxy={'/api':'http://localhost:4000'}
export default defineConfig({root,plugins:[react(),tailwindcss()],server:{port:5173,proxy:apiProxy},preview:{proxy:apiProxy}})

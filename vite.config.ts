import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

// Las mismas cabeceras de seguridad que Vercel, para probar la CSP con `vite preview`.
const cabecerasVercel: Record<string, string> = Object.fromEntries(
  (JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers[0].headers as Array<{ key: string; value: string }>)
    .map((h) => [h.key, h.value]),
)

/**
 * En producción Vercel sirve /api/*.ts como funciones. En desarrollo este plugin
 * hace lo mismo: carga la ruta con Vite y le pasa un Request estándar, para que
 * la llave de CloudConvert nunca tenga que estar en el navegador.
 */
function apiLocal(): Plugin {
  return {
    name: 'api-local',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost')
        const m = url.pathname.match(/^\/api\/([a-z-]+)$/)
        if (!m) return next()
        // Se lee .env en cada petición: si cambias la llave no hay que reiniciar.
        // (loadEnv da prioridad a process.env, así que primero se borra lo viejo.)
        const claves = ['CLOUDCONVERT_API_KEY', 'ALLOWED_ORIGINS']
        for (const k of claves) delete process.env[k]
        const env = loadEnv(server.config.mode, process.cwd(), '')
        for (const k of claves) {
          if (env[k]) process.env[k] = env[k]
        }
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`)
          const handler = mod[req.method || 'GET']
          if (typeof handler !== 'function') {
            res.statusCode = 405
            return res.end()
          }
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          })
          const response: Response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (e) {
          // Ruta inexistente u otro fallo: dejar que Vite responda.
          if (String(e).includes('Failed to load')) return next()
          console.error(e)
          res.statusCode = 500
          res.end('{"error":"Error interno"}')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiLocal()],
  define: {
    global: 'globalThis',
  },
  preview: {
    headers: cabecerasVercel,
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        // Librerías grandes en archivos aparte: se cachean por separado y la
        // app no se vuelve a descargar entera cuando solo cambia nuestro código.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('firebase') || id.includes('@grpc') || id.includes('protobuf')) return 'firebase'
          if (id.includes('gsap')) return 'gsap'
          if (id.includes('framer-motion') || id.includes('motion-')) return 'motion'
          if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react'
        },
      },
    },
  },
})

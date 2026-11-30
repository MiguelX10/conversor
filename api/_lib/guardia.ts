// Revisiones comunes a todas las rutas /api.

import { ErrorPeticion } from './cloudconvert.js'

const ORIGENES_EXTRA = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

/**
 * Solo aceptamos peticiones hechas desde nuestra propia página.
 * El Origin lo pone el navegador y una página ajena no lo puede falsificar.
 */
export function revisarOrigen(req: Request) {
  const origen = req.headers.get('origin')
  if (!origen) {
    // Los GET del mismo origen a veces no traen Origin; Sec-Fetch-Site sí.
    const sitio = req.headers.get('sec-fetch-site')
    if (req.method === 'GET' && (sitio === 'same-origin' || sitio === null)) return
    throw new ErrorPeticion('Origen no permitido', 403)
  }
  let host: string
  try {
    host = new URL(origen).host
  } catch {
    throw new ErrorPeticion('Origen no permitido', 403)
  }
  const propio = req.headers.get('x-forwarded-host') || req.headers.get('host')
  if (host === propio || ORIGENES_EXTRA.includes(origen)) return
  throw new ErrorPeticion('Origen no permitido', 403)
}

// Límite por IP en memoria. En Vercel cada instancia lleva su cuenta, así que es
// un freno de mejor esfuerzo contra abuso rápido, no un cupo exacto.
const ventanas = new Map<string, number[]>()

export function limitarPorIp(req: Request, clave: string, maximo: number, ventanaMs: number) {
  const ip =
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'local'
  const id = `${clave}:${ip}`
  const ahora = Date.now()
  const marcas = (ventanas.get(id) || []).filter((t) => ahora - t < ventanaMs)
  if (marcas.length >= maximo) {
    throw new ErrorPeticion('Demasiadas peticiones, espera un momento', 429)
  }
  marcas.push(ahora)
  ventanas.set(id, marcas)
  if (ventanas.size > 5000) {
    for (const [k, v] of ventanas) if (!v.some((t) => ahora - t < ventanaMs)) ventanas.delete(k)
  }
}

export async function leerJson(req: Request, maxBytes = 4096): Promise<unknown> {
  if (!req.headers.get('content-type')?.includes('application/json')) {
    throw new ErrorPeticion('Se esperaba JSON', 415)
  }
  const texto = await req.text()
  if (texto.length > maxBytes) throw new ErrorPeticion('Petición demasiado grande', 413)
  try {
    return JSON.parse(texto)
  } catch {
    throw new ErrorPeticion('JSON inválido')
  }
}

export function responder(datos: unknown, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

/** Convierte cualquier error en una respuesta sin filtrar detalles internos. */
export function responderError(e: unknown) {
  if (e instanceof ErrorPeticion) return responder({ error: e.message }, e.status)
  console.error('[api]', e)
  return responder({ error: 'Error interno' }, 500)
}

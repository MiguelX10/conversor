// Verificación del token de Firebase Auth (inicio de sesión con Google, etc.).
//
// Se revisa la firma con las llaves públicas de Google, el emisor, la audiencia
// (nuestro proyecto) y la caducidad. No hace falta ninguna credencial secreta.

import { createRemoteJWKSet, jwtVerify } from 'jose'
import { ErrorPeticion } from './cloudconvert.js'

const PROYECTO = process.env.FIREBASE_PROJECT_ID || 'conversor-3b620'
const LLAVES = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)

export interface Sesion {
  uid: string | null // null = visitante anónimo
}

export async function leerSesion(req: Request): Promise<Sesion> {
  const cabecera = req.headers.get('authorization')
  if (!cabecera) return { uid: null }
  const m = cabecera.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)
  if (!m) throw new ErrorPeticion('Sesión inválida', 401)
  try {
    const { payload } = await jwtVerify(m[1], LLAVES, {
      issuer: `https://securetoken.google.com/${PROYECTO}`,
      audience: PROYECTO,
      algorithms: ['RS256'],
    })
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
      throw new Error('sub inválido')
    }
    return { uid: payload.sub }
  } catch {
    throw new ErrorPeticion('Tu sesión expiró, vuelve a entrar', 401)
  }
}

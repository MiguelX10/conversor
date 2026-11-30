// POST /api/jobs — crea un job de conversión y devuelve los formularios de subida.
import { crearJob, revisarPeticion } from './_lib/cloudconvert.js'
import { cobrarCupoDiario, leerJson, limitarPorIp, responder, responderError, revisarOrigen } from './_lib/guardia.js'
import { leerSesion } from './_lib/sesion.js'

export async function POST(req: Request) {
  try {
    revisarOrigen(req)
    limitarPorIp(req, 'jobs', 15, 10 * 60 * 1000) // ráfagas: 15 jobs cada 10 min por IP
    const { uid } = await leerSesion(req)
    const peticion = revisarPeticion(await leerJson(req))
    cobrarCupoDiario(req, uid) // se cobra solo si la petición es válida
    return responder(await crearJob(peticion), 201)
  } catch (e) {
    return responderError(e)
  }
}

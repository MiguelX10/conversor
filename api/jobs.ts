// POST /api/jobs — crea un job de conversión y devuelve los formularios de subida.
import { crearJob, revisarPeticion } from './_lib/cloudconvert.js'
import { leerJson, limitarPorIp, responder, responderError, revisarOrigen } from './_lib/guardia.js'

export async function POST(req: Request) {
  try {
    revisarOrigen(req)
    limitarPorIp(req, 'jobs', 15, 10 * 60 * 1000) // 15 jobs cada 10 min por IP
    const peticion = revisarPeticion(await leerJson(req))
    return responder(await crearJob(peticion), 201)
  } catch (e) {
    return responderError(e)
  }
}

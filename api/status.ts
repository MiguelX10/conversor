// GET /api/status?id=<jobId> — estado del job y, al terminar, los archivos listos.
import { estadoJob } from './_lib/cloudconvert.js'
import { limitarPorIp, responder, responderError, revisarOrigen } from './_lib/guardia.js'

export async function GET(req: Request) {
  try {
    revisarOrigen(req)
    limitarPorIp(req, 'status', 240, 10 * 60 * 1000)
    const id = new URL(req.url).searchParams.get('id') || ''
    return responder(await estadoJob(id))
  } catch (e) {
    return responderError(e)
  }
}

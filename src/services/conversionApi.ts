// Cliente del puente /api. El navegador ya no conoce la llave de CloudConvert:
// pide un job al servidor, sube los archivos directo al almacenamiento temporal
// de CloudConvert (URL firmada) y consulta el estado por /api/status.

import { auth } from '../config/firebase'

/** Token de la sesión actual (si hay) para que el servidor sepa quién convierte. */
async function cabecerasSesion(): Promise<Record<string, string>> {
  const usuario = auth.currentUser
  if (!usuario) return {}
  return { Authorization: `Bearer ${await usuario.getIdToken()}` }
}

export interface PeticionConversion {
  operation: 'convert' | 'optimize' | 'merge' | 'split'
  input_format?: string
  output_format?: string
  options?: Record<string, string | number | boolean>
}

export interface ArchivoListo {
  filename: string
  url: string
  size: number
}

type Progreso = (fase: 'uploading' | 'converting' | 'downloading', porcentaje: number, mensaje: string) => void

async function leerError(r: Response): Promise<string> {
  try {
    const d = await r.json()
    if (d?.error) return d.error
  } catch {
    /* sin cuerpo */
  }
  return `Error ${r.status}`
}

export async function convertirEnServidor(
  peticion: PeticionConversion,
  archivos: File[],
  onProgreso: Progreso,
  señal?: AbortSignal,
): Promise<ArchivoListo[]> {
  onProgreso('uploading', 10, 'Preparando conversión...')
  const r = await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await cabecerasSesion()) },
    body: JSON.stringify({ ...peticion, files: archivos.length }),
    signal: señal,
  })
  if (!r.ok) throw new Error(await leerError(r))
  const { jobId, uploads } = (await r.json()) as {
    jobId: string
    uploads: Array<{ url: string; parameters: Record<string, string> }>
  }

  for (let i = 0; i < archivos.length; i++) {
    const form = new FormData()
    for (const [k, v] of Object.entries(uploads[i].parameters)) form.append(k, v)
    form.append('file', archivos[i])
    onProgreso('uploading', 15 + Math.round(((i + 0.5) / archivos.length) * 30),
      archivos.length > 1 ? `Subiendo archivo ${i + 1} de ${archivos.length}...` : 'Subiendo archivo...')
    const sub = await fetch(uploads[i].url, { method: 'POST', body: form, signal: señal })
    if (!sub.ok) throw new Error(`No se pudo subir ${archivos[i].name}`)
  }

  // Sondeo con espera creciente (máx. ~5 min).
  const inicio = Date.now()
  let espera = 1500
  for (;;) {
    if (Date.now() - inicio > 5 * 60 * 1000) throw new Error('La conversión tomó demasiado tiempo')
    await new Promise((res) => setTimeout(res, espera))
    espera = Math.min(espera * 1.3, 5000)
    const s = await fetch(`/api/status?id=${encodeURIComponent(jobId)}`, { signal: señal })
    if (!s.ok) throw new Error(await leerError(s))
    const estado = (await s.json()) as { status: string; files: ArchivoListo[] }
    if (estado.status === 'error') throw new Error('El servicio no pudo convertir este archivo')
    if (estado.status === 'finished' && estado.files.length) return estado.files
    const t = (Date.now() - inicio) / 1000
    onProgreso('converting', Math.min(88, 50 + Math.round(38 * (1 - Math.exp(-t / 25)))), 'Convirtiendo...')
  }
}

/** Descarga solo desde el almacenamiento de CloudConvert (nada de URLs arbitrarias). */
export async function descargar(url: string, señal?: AbortSignal): Promise<Blob> {
  const u = new URL(url)
  if (u.protocol !== 'https:' || !/(^|\.)cloudconvert\.com$/.test(u.hostname)) {
    throw new Error('URL de descarga no confiable')
  }
  const r = await fetch(u, { signal: señal })
  if (!r.ok) throw new Error('No se pudo descargar el resultado')
  return r.blob()
}

/** Nombre de archivo seguro para guardar en disco. */
export function nombreSeguro(nombre: string): string {
  // eslint-disable-next-line no-control-regex
  const limpio = nombre.replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_').replace(/^\.+/, '').trim()
  return limpio.slice(0, 180) || 'archivo_convertido'
}

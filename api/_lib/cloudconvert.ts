// Puente seguro hacia CloudConvert.
//
// La llave vive SOLO en el servidor (CLOUDCONVERT_API_KEY, sin prefijo VITE_).
// El navegador nunca arma el job: manda una petición pequeña que aquí se revisa
// contra una lista blanca y se traduce al payload de CloudConvert. Así nadie
// puede usar nuestra cuenta para operaciones, formatos u opciones que la app no
// ofrece.

const API = 'https://api.cloudconvert.com/v2'

// Formatos que la app realmente ofrece (entrada o salida).
export const FORMATOS = new Set([
  'pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'html', 'htm', 'txt', 'rtf', 'odt', 'pages',
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'bmp', 'tiff', 'tif', 'svg', 'ico', 'eps',
  'mp4', 'avi', 'mov', 'mkv', 'webm', 'wmv', 'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a',
  'epub', 'mobi', 'azw3', 'rar', 'zip', '7z', 'tar', 'dwg', 'dxf', 'md', 'json', 'csv', 'xml',
])

const OPERACIONES = new Set(['convert', 'optimize', 'merge', 'split'])
const MAX_ARCHIVOS = 20

export interface PeticionJob {
  operation: 'convert' | 'optimize' | 'merge' | 'split'
  input_format?: string
  output_format?: string
  files: number
  options?: Record<string, unknown>
}

export class ErrorPeticion extends Error {
  status: number
  constructor(mensaje: string, status = 400) {
    super(mensaje)
    this.status = status
  }
}

const entero = (v: unknown, min: number, max: number, campo: string) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
    throw new ErrorPeticion(`Opción inválida: ${campo}`)
  }
  return v
}

const formato = (v: unknown, campo: string) => {
  if (typeof v !== 'string' || !FORMATOS.has(v.toLowerCase())) {
    throw new ErrorPeticion(`Formato no permitido: ${campo}`)
  }
  return v.toLowerCase()
}

/** Revisa la petición del navegador y devuelve solo lo permitido. */
export function revisarPeticion(cuerpo: unknown): PeticionJob {
  if (!cuerpo || typeof cuerpo !== 'object') throw new ErrorPeticion('Cuerpo inválido')
  const c = cuerpo as Record<string, unknown>

  if (typeof c.operation !== 'string' || !OPERACIONES.has(c.operation)) {
    throw new ErrorPeticion('Operación no permitida')
  }
  const operation = c.operation as PeticionJob['operation']
  const files = entero(c.files, 1, operation === 'merge' ? MAX_ARCHIVOS : 1, 'files')
  if (operation === 'merge' && files < 2) throw new ErrorPeticion('Se necesitan al menos 2 archivos')

  const limpio: PeticionJob = { operation, files }
  if (c.input_format !== undefined) limpio.input_format = formato(c.input_format, 'input_format')
  if (c.output_format !== undefined) limpio.output_format = formato(c.output_format, 'output_format')
  if (operation === 'convert' && !limpio.output_format) throw new ErrorPeticion('Falta output_format')

  // Solo las opciones que usa la app, con sus rangos.
  const o = (c.options && typeof c.options === 'object' ? c.options : {}) as Record<string, unknown>
  const opciones: Record<string, unknown> = {}
  for (const [clave, valor] of Object.entries(o)) {
    switch (clave) {
      case 'quality':
      case 'image_quality':
        opciones[clave] = entero(valor, 1, 100, clave)
        break
      case 'width':
        opciones[clave] = entero(valor, 16, 8000, clave)
        break
      case 'pages_per_file':
        opciones[clave] = entero(valor, 1, 1000, clave)
        break
      case 'fit':
        if (valor !== 'scale' && valor !== 'max') throw new ErrorPeticion('Opción inválida: fit')
        opciones[clave] = valor
        break
      case 'background':
        if (typeof valor !== 'string' || !/^(#[0-9a-f]{6}|[a-z]{3,20})$/i.test(valor)) {
          throw new ErrorPeticion('Opción inválida: background')
        }
        opciones[clave] = valor
        break
      case 'video_codec':
        if (valor !== 'x264' && valor !== 'h264') throw new ErrorPeticion('Opción inválida: video_codec')
        opciones[clave] = 'x264'
        break
      case 'preset':
        if (!['fast', 'medium', 'slow'].includes(String(valor))) throw new ErrorPeticion('Opción inválida: preset')
        opciones[clave] = valor
        break
      case 'height':
        opciones[clave] = entero(valor, 144, 2160, clave)
        break
      case 'profile':
        // Perfiles de optimize de CloudConvert que usa la app.
        if (!['web', 'print', 'max', 'archive'].includes(String(valor))) {
          throw new ErrorPeticion('Opción inválida: profile')
        }
        opciones[clave] = valor
        break
      case 'pages':
        // Rangos tipo "1-5,8,10-12"
        if (typeof valor !== 'string' || !/^\s*\d+(\s*-\s*\d+)?(\s*,\s*\d+(\s*-\s*\d+)?){0,49}\s*$/.test(valor)) {
          throw new ErrorPeticion('Rango de páginas inválido')
        }
        opciones[clave] = valor.replace(/\s+/g, '')
        break
      default:
        throw new ErrorPeticion(`Opción no permitida: ${clave}`)
    }
  }
  limpio.options = opciones
  return limpio
}

/** Traduce la petición revisada al job de CloudConvert. */
export function armarJob(p: PeticionJob) {
  const tasks: Record<string, Record<string, unknown>> = {}
  const subidas = Array.from({ length: p.files }, (_, i) => `subir-${i}`)
  for (const nombre of subidas) tasks[nombre] = { operation: 'import/upload' }

  const proceso: Record<string, unknown> = {
    operation: p.operation,
    input: p.files === 1 ? subidas[0] : subidas,
    ...p.options,
  }
  if (p.input_format) proceso.input_format = p.input_format
  if (p.output_format) proceso.output_format = p.output_format
  tasks.procesar = proceso
  tasks.exportar = { operation: 'export/url', input: 'procesar' }

  return { tasks, tag: 'convertpro' }
}

function llave(): string {
  const k = process.env.CLOUDCONVERT_API_KEY
  if (!k) throw new ErrorPeticion('Servicio de conversión no configurado', 503)
  return k
}

/** Llama a CloudConvert sin devolver al navegador detalles internos. */
async function cc(ruta: string, init?: RequestInit) {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${llave()}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })
  if (!r.ok) {
    const texto = await r.text().catch(() => '')
    console.error('[cloudconvert]', r.status, texto.slice(0, 500))
    if (r.status === 402) throw new ErrorPeticion('Se agotaron los créditos de conversión de hoy', 402)
    if (r.status === 429) throw new ErrorPeticion('Demasiadas conversiones, intenta en un momento', 429)
    if (r.status === 422) throw new ErrorPeticion('Esa combinación de formatos no es compatible', 422)
    throw new ErrorPeticion('El servicio de conversión no respondió', 502)
  }
  return r.json()
}

export async function crearJob(p: PeticionJob) {
  const { data } = await cc('/jobs', { method: 'POST', body: JSON.stringify(armarJob(p)) })
  const tareas: Array<{ id: string; name: string; result?: { form?: { url: string; parameters: Record<string, string> } } }> = data.tasks
  const uploads = tareas
    .filter((t) => t.name.startsWith('subir-'))
    .sort((a, b) => Number(a.name.slice(6)) - Number(b.name.slice(6)))
    .map((t) => {
      const form = t.result?.form
      if (!form) throw new ErrorPeticion('No se pudo preparar la subida', 502)
      return { url: form.url, parameters: form.parameters }
    })
  return { jobId: data.id as string, uploads }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Estado del job: solo lo que el navegador necesita. */
export async function estadoJob(id: string) {
  if (!UUID.test(id)) throw new ErrorPeticion('Id inválido')
  const { data } = await cc(`/jobs/${id}`)
  if (data.tag !== 'convertpro') throw new ErrorPeticion('Id inválido', 404)
  const tareas: Array<{ name: string; status: string; result?: { files?: Array<{ filename: string; url: string; size?: number }> } }> = data.tasks
  const exportar = tareas.find((t) => t.name === 'exportar')
  const fallo = tareas.find((t) => t.status === 'error')
  return {
    status: fallo ? 'error' : (data.status as string),
    files: (exportar?.status === 'finished' ? exportar.result?.files ?? [] : []).map((f) => ({
      filename: f.filename,
      url: f.url,
      size: f.size ?? 0,
    })),
  }
}

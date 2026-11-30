// Conversión en el navegador: gratis, sin límite y privada (el archivo nunca
// sale de la computadora). Se usa para todo lo que el navegador puede hacer
// bien; lo demás (Office, video, audio, eBooks…) va al servidor.
//
// Las librerías pesadas (pdf-lib, pdf.js, fflate) se cargan solo cuando hacen
// falta, para no engordar la carga inicial de la página.

export interface OpcionesLocal {
  toolId: string
  formatoSalida?: string // convert-images
  calidad?: number // 1-100
  fondo?: string // jpg: color de fondo para la transparencia
  ancho?: number // redimensionar (máximo)
  modoDivision?: 'pages' | 'range'
  paginas?: string // "5" o "1-5,8,10-12"
}

export interface Resultado {
  blob: Blob
  filename: string
}

type Progreso = (porcentaje: number, mensaje: string) => void

const IMAGENES_ENTRADA = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'ico', 'svg'])
const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const MAX_LADO = 8000 // evita que una imagen enorme tumbe la pestaña
const MAX_PAGINAS_IMAGEN = 200

const extension = (n: string) => n.split('.').pop()?.toLowerCase() ?? ''
const base = (n: string) => n.replace(/\.[^/.]+$/, '') || 'archivo'

const HERRAMIENTAS_LOCALES = new Set([
  'jpg-to-pdf', 'merge-pdfs', 'split-pdf', 'pdf-to-jpg', 'pdf-to-txt',
  'png-to-jpg', 'jpg-to-png', 'webp-to-jpg', 'jpg-to-webp', 'bmp-to-png', 'ico-to-png',
  'svg-to-png', 'optimize-image', 'convert-images',
  'txt-to-pdf', 'json-to-csv', 'xml-to-json',
])

/** ¿Esta herramienta, con estos archivos, se puede hacer en el navegador? */
export function sePuedeLocal(toolId: string, archivos: File[]): boolean {
  if (!HERRAMIENTAS_LOCALES.has(toolId)) return false
  if (toolId === 'convert-images' || toolId === 'optimize-image') {
    // HEIC y TIFF no los decodifican todos los navegadores → servidor.
    return archivos.every((f) => IMAGENES_ENTRADA.has(extension(f.name)))
  }
  return true
}

export async function convertirLocal(archivos: File[], o: OpcionesLocal, onProgreso: Progreso): Promise<Resultado[]> {
  onProgreso(10, 'Procesando en tu navegador...')
  switch (o.toolId) {
    case 'jpg-to-pdf':
      return [await imagenesAPdf(archivos, onProgreso)]
    case 'merge-pdfs':
      return [await unirPdfs(archivos, onProgreso)]
    case 'split-pdf':
      return [await dividirPdf(archivos[0], o, onProgreso)]
    case 'pdf-to-jpg':
      return [await pdfAImagenes(archivos[0], o, onProgreso)]
    case 'pdf-to-txt':
      return [await pdfATexto(archivos[0], onProgreso)]
    case 'txt-to-pdf':
      return [await textoAPdf(archivos[0])]
    case 'json-to-csv':
      return [await jsonACsv(archivos[0])]
    case 'xml-to-json':
      return [await xmlAJson(archivos[0])]
    default: {
      const salida =
        o.toolId === 'convert-images' ? o.formatoSalida || 'png'
        : o.toolId === 'optimize-image' ? 'jpg'
        : o.toolId.split('-to-')[1] || 'png'
      const resultados: Resultado[] = []
      for (let i = 0; i < archivos.length; i++) {
        onProgreso(10 + Math.round((i / archivos.length) * 80), `Convirtiendo imagen ${i + 1} de ${archivos.length}...`)
        resultados.push(await convertirImagen(archivos[i], salida, o))
      }
      return resultados
    }
  }
}

// ---------- Imágenes ----------

function cargarImagen(archivo: Blob): Promise<HTMLImageElement> {
  // <img> no ejecuta scripts de un SVG, así que es seguro también para SVG.
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    img.src = url
  })
}

function medidas(w: number, h: number, ancho?: number) {
  let escala = 1
  if (ancho && w > ancho) escala = ancho / w
  const lado = Math.max(w, h) * escala
  if (lado > MAX_LADO) escala *= MAX_LADO / lado
  return { w: Math.max(1, Math.round(w * escala)), h: Math.max(1, Math.round(h * escala)) }
}

function lienzoABlob(canvas: HTMLCanvasElement, tipo: string, calidad: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('El navegador no pudo crear la imagen'))), tipo, calidad),
  )
}

async function convertirImagen(archivo: File, salida: string, o: OpcionesLocal): Promise<Resultado> {
  const img = await cargarImagen(archivo)
  const ancho0 = img.naturalWidth || 1024 // SVG sin tamaño
  const alto0 = img.naturalHeight || 1024
  const { w, h } = medidas(ancho0, alto0, o.ancho)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Tu navegador no permite convertir imágenes')
  const tipo = MIME[salida] || 'image/png'
  if (tipo === 'image/jpeg') {
    ctx.fillStyle = o.fondo && o.fondo !== 'transparent' ? o.fondo : '#ffffff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  const blob = await lienzoABlob(canvas, tipo, (o.calidad ?? 85) / 100)
  const sufijo = o.toolId === 'optimize-image' ? '_optimizado' : ''
  return { blob, filename: `${base(archivo.name)}${sufijo}.${salida === 'jpeg' ? 'jpg' : salida}` }
}

// ---------- PDF ----------

async function imagenesAPdf(archivos: File[], onProgreso: Progreso): Promise<Resultado> {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  for (let i = 0; i < archivos.length; i++) {
    onProgreso(10 + Math.round((i / archivos.length) * 80), `Agregando imagen ${i + 1} de ${archivos.length}...`)
    const f = archivos[i]
    const bytes = new Uint8Array(await f.arrayBuffer())
    const imagen = extension(f.name) === 'png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
    const pagina = pdf.addPage([imagen.width, imagen.height])
    pagina.drawImage(imagen, { x: 0, y: 0, width: imagen.width, height: imagen.height })
  }
  const nombre = archivos.length === 1 ? base(archivos[0].name) : 'imagenes'
  return { blob: new Blob([await pdf.save()], { type: 'application/pdf' }), filename: `${nombre}.pdf` }
}

async function abrirPdf(archivo: File) {
  const { PDFDocument } = await import('pdf-lib')
  try {
    return await PDFDocument.load(await archivo.arrayBuffer())
  } catch {
    throw new Error(`${archivo.name} está dañado o protegido con contraseña`)
  }
}

async function unirPdfs(archivos: File[], onProgreso: Progreso): Promise<Resultado> {
  const { PDFDocument } = await import('pdf-lib')
  const destino = await PDFDocument.create()
  for (let i = 0; i < archivos.length; i++) {
    onProgreso(10 + Math.round((i / archivos.length) * 80), `Uniendo ${i + 1} de ${archivos.length}...`)
    const origen = await abrirPdf(archivos[i])
    const paginas = await destino.copyPages(origen, origen.getPageIndices())
    paginas.forEach((p) => destino.addPage(p))
  }
  return { blob: new Blob([await destino.save()], { type: 'application/pdf' }), filename: 'pdf_unido.pdf' }
}

/** "1-5,8,10-12" → [[0..4],[7],[9..11]] (índices base 0), validado contra el total. */
export function leerRangos(texto: string, total: number): number[][] {
  const grupos: number[][] = []
  for (const parte of texto.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = parte.match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!m) throw new Error(`Rango inválido: "${parte}"`)
    const a = Number(m[1])
    const b = Number(m[2] ?? m[1])
    if (a < 1 || b < a || b > total) throw new Error(`El rango ${parte} no existe: el PDF tiene ${total} páginas`)
    grupos.push(Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i))
  }
  if (!grupos.length) throw new Error('Escribe al menos un rango de páginas')
  return grupos
}

async function zip(archivos: Array<{ nombre: string; datos: Uint8Array }>, nombre: string): Promise<Resultado> {
  const { zipSync } = await import('fflate')
  const entrada: Record<string, Uint8Array> = {}
  for (const a of archivos) entrada[a.nombre] = a.datos
  return { blob: new Blob([zipSync(entrada, { level: 0 })], { type: 'application/zip' }), filename: nombre }
}

async function dividirPdf(archivo: File, o: OpcionesLocal, onProgreso: Progreso): Promise<Resultado> {
  const { PDFDocument } = await import('pdf-lib')
  const origen = await abrirPdf(archivo)
  const total = origen.getPageCount()
  let grupos: number[][]
  if (o.modoDivision === 'range') {
    grupos = leerRangos(o.paginas || '', total)
  } else {
    const porArchivo = Math.max(1, Math.min(total, parseInt(o.paginas || '1', 10) || 1))
    grupos = []
    for (let i = 0; i < total; i += porArchivo) {
      grupos.push(Array.from({ length: Math.min(porArchivo, total - i) }, (_, k) => i + k))
    }
  }
  const nombre = base(archivo.name)
  const partes: Array<{ nombre: string; datos: Uint8Array }> = []
  for (let g = 0; g < grupos.length; g++) {
    onProgreso(10 + Math.round((g / grupos.length) * 80), `Creando parte ${g + 1} de ${grupos.length}...`)
    const nuevo = await PDFDocument.create()
    const paginas = await nuevo.copyPages(origen, grupos[g])
    paginas.forEach((p) => nuevo.addPage(p))
    const ini = grupos[g][0] + 1
    const fin = grupos[g][grupos[g].length - 1] + 1
    partes.push({ nombre: `${nombre}_paginas_${ini === fin ? ini : `${ini}-${fin}`}.pdf`, datos: await nuevo.save() })
  }
  if (partes.length === 1) {
    return { blob: new Blob([partes[0].datos], { type: 'application/pdf' }), filename: partes[0].nombre }
  }
  return zip(partes, `${nombre}_dividido.zip`)
}

async function pdfjs() {
  const lib = await import('pdfjs-dist')
  const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  lib.GlobalWorkerOptions.workerSrc = worker
  return lib
}

async function cargarConPdfjs(archivo: File) {
  const lib = await pdfjs()
  try {
    // isEvalSupported: false → pdf.js no usa eval (y respeta la CSP).
    return await lib.getDocument({ data: await archivo.arrayBuffer(), isEvalSupported: false }).promise
  } catch {
    throw new Error(`${archivo.name} está dañado o protegido con contraseña`)
  }
}

async function pdfAImagenes(archivo: File, o: OpcionesLocal, onProgreso: Progreso): Promise<Resultado> {
  const doc = await cargarConPdfjs(archivo)
  const total = Math.min(doc.numPages, MAX_PAGINAS_IMAGEN)
  const nombre = base(archivo.name)
  const imagenes: Array<{ nombre: string; datos: Uint8Array }> = []
  for (let n = 1; n <= total; n++) {
    onProgreso(10 + Math.round(((n - 1) / total) * 80), `Página ${n} de ${total}...`)
    const pagina = await doc.getPage(n)
    const vista0 = pagina.getViewport({ scale: 1 })
    const escala = Math.min(2, MAX_LADO / Math.max(vista0.width, vista0.height)) // ~144 dpi
    const vista = pagina.getViewport({ scale: escala })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(vista.width)
    canvas.height = Math.ceil(vista.height)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await pagina.render({ canvas, canvasContext: ctx, viewport: vista }).promise
    const blob = await lienzoABlob(canvas, 'image/jpeg', (o.calidad ?? 90) / 100)
    imagenes.push({ nombre: `${nombre}_pagina_${String(n).padStart(3, '0')}.jpg`, datos: new Uint8Array(await blob.arrayBuffer()) })
    pagina.cleanup()
  }
  await doc.destroy()
  if (imagenes.length === 1) {
    return { blob: new Blob([imagenes[0].datos], { type: 'image/jpeg' }), filename: imagenes[0].nombre }
  }
  return zip(imagenes, `${nombre}_imagenes.zip`)
}

async function pdfATexto(archivo: File, onProgreso: Progreso): Promise<Resultado> {
  const doc = await cargarConPdfjs(archivo)
  const paginas: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    onProgreso(10 + Math.round(((n - 1) / doc.numPages) * 80), `Leyendo página ${n} de ${doc.numPages}...`)
    const contenido = await (await doc.getPage(n)).getTextContent()
    let linea = ''
    const lineas: string[] = []
    for (const item of contenido.items) {
      if (!('str' in item)) continue
      linea += item.str
      if (item.hasEOL) {
        lineas.push(linea)
        linea = ''
      }
    }
    if (linea) lineas.push(linea)
    paginas.push(lineas.join('\n'))
  }
  await doc.destroy()
  const texto = paginas.join('\n\n\f\n\n')
  if (!texto.trim()) throw new Error('Este PDF no tiene texto seleccionable (parece escaneado)')
  return { blob: new Blob([texto], { type: 'text/plain;charset=utf-8' }), filename: `${base(archivo.name)}.txt` }
}

async function textoAPdf(archivo: File): Promise<Resultado> {
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const fuente = await pdf.embedFont(StandardFonts.Helvetica)
  const [ancho, alto, margen, tam] = [595, 842, 50, 11] // A4
  const interlineado = tam * 1.45
  // Helvetica estándar solo cubre WinAnsi: se cambia lo que no pueda dibujar.
  const seguro = (s: string) =>
    [...s.replace(/\t/g, '    ')].map((c) => { try { fuente.encodeText(c); return c } catch { return '?' } }).join('')

  const lineas: string[] = []
  for (const parrafo of (await archivo.text()).replace(/\r\n?/g, '\n').split('\n')) {
    let actual = ''
    for (const palabra of seguro(parrafo).split(/(\s+)/)) {
      const prueba = actual + palabra
      if (fuente.widthOfTextAtSize(prueba, tam) > ancho - margen * 2 && actual) {
        lineas.push(actual.trimEnd())
        actual = palabra.trimStart()
      } else {
        actual = prueba
      }
    }
    lineas.push(actual)
  }
  const porPagina = Math.floor((alto - margen * 2) / interlineado)
  for (let i = 0; i < Math.max(1, lineas.length); i += porPagina) {
    const pagina = pdf.addPage([ancho, alto])
    lineas.slice(i, i + porPagina).forEach((l, k) =>
      pagina.drawText(l, { x: margen, y: alto - margen - (k + 1) * interlineado, size: tam, font: fuente }),
    )
  }
  return { blob: new Blob([await pdf.save()], { type: 'application/pdf' }), filename: `${base(archivo.name)}.pdf` }
}

// ---------- Datos ----------

async function jsonACsv(archivo: File): Promise<Resultado> {
  let datos: unknown
  try {
    datos = JSON.parse(await archivo.text())
  } catch {
    throw new Error('El archivo no es un JSON válido')
  }
  const filas: Record<string, unknown>[] = (Array.isArray(datos) ? datos : [datos]).map((f) =>
    f && typeof f === 'object' ? (f as Record<string, unknown>) : { valor: f },
  )
  const columnas = [...new Set(filas.flatMap((f) => Object.keys(f)))]
  const celda = (v: unknown) => {
    let s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    // Evita inyección de fórmulas al abrir el CSV en Excel (=, +, -, @).
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [columnas.map(celda).join(','), ...filas.map((f) => columnas.map((c) => celda(f[c])).join(','))].join('\r\n')
  // BOM para que Excel abra bien los acentos.
  return { blob: new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), filename: `${base(archivo.name)}.csv` }
}

function nodoAObjeto(nodo: Element): unknown {
  const obj: Record<string, unknown> = {}
  for (const a of Array.from(nodo.attributes)) obj[`@${a.name}`] = a.value
  const hijos = Array.from(nodo.children)
  if (!hijos.length) {
    const texto = nodo.textContent?.trim() ?? ''
    return Object.keys(obj).length ? { ...obj, ...(texto ? { '#text': texto } : {}) } : texto
  }
  for (const h of hijos) {
    const v = nodoAObjeto(h)
    if (h.tagName in obj) {
      const previo = obj[h.tagName]
      obj[h.tagName] = Array.isArray(previo) ? [...previo, v] : [previo, v]
    } else {
      obj[h.tagName] = v
    }
  }
  return obj
}

async function xmlAJson(archivo: File): Promise<Resultado> {
  // DOMParser con text/xml no ejecuta scripts ni carga entidades externas.
  const doc = new DOMParser().parseFromString(await archivo.text(), 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('El archivo no es un XML válido')
  const raiz = doc.documentElement
  const json = JSON.stringify({ [raiz.tagName]: nodoAObjeto(raiz) }, null, 2)
  return { blob: new Blob([json], { type: 'application/json' }), filename: `${base(archivo.name)}.json` }
}

/** Para la etiqueta "En tu navegador" de las tarjetas. */
export const esHerramientaLocal = (toolId: string) => HERRAMIENTAS_LOCALES.has(toolId)

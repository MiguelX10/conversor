import { useRef } from 'react'
import { Cloud, Download, Loader2, ShieldCheck, Upload, Wand2 } from 'lucide-react'
import { gsap, useGSAP, reducirMovimiento } from '../lib/gsap'

interface Props {
  estado: 'uploading' | 'converting' | 'downloading' | 'error' | 'idle' | 'completed'
  progreso: number
  mensaje: string
  local: boolean
}

const PASOS_SERVIDOR = [
  { clave: 'uploading', texto: 'Subir', Icono: Upload },
  { clave: 'converting', texto: 'Convertir', Icono: Wand2 },
  { clave: 'downloading', texto: 'Descargar', Icono: Download },
] as const

export default function ProgresoConversion({ estado, progreso, mensaje, local }: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  const valor = useRef({ v: 0 })

  // Entrada del panel.
  useGSAP(() => {
    if (reducirMovimiento()) return
    gsap.from(raiz.current, { y: 16, opacity: 0, duration: 0.5 })
    gsap.to('[data-brillo]', { xPercent: 300, duration: 1.6, ease: 'power1.inOut', repeat: -1 })
  }, { scope: raiz })

  // La barra y el número avanzan suave aunque el progreso llegue a saltos.
  useGSAP(() => {
    const barra = raiz.current?.querySelector<HTMLElement>('[data-barra]')
    const numero = raiz.current?.querySelector<HTMLElement>('[data-numero]')
    if (!barra || !numero) return
    gsap.to(valor.current, {
      v: progreso,
      duration: reducirMovimiento() ? 0 : 0.8,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: () => {
        barra.style.transform = `scaleX(${valor.current.v / 100})`
        numero.textContent = `${Math.round(valor.current.v)}%`
      },
    })
  }, { scope: raiz, dependencies: [progreso] })

  const indice = PASOS_SERVIDOR.findIndex((p) => p.clave === estado)

  return (
    <div ref={raiz} className="mt-8 rounded-2xl border p-5 sm:p-6" style={{ backgroundColor: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)' }} role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin" style={{ color: 'var(--accent)' }} />
          <p className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{mensaje || 'Procesando...'}</p>
        </div>
        <span data-numero className="font-mono text-sm font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>0%</span>
      </div>

      <div className="relative mt-4 h-2 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-primary)' }}>
        <div data-barra className="absolute inset-0 origin-left scale-x-0 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400" />
        <div data-brillo className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      </div>

      {local ? (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          Se está procesando en tu navegador: el archivo no sale de tu computadora.
        </p>
      ) : (
        <ol className="mt-5 grid grid-cols-3 gap-2 text-xs">
          {PASOS_SERVIDOR.map(({ clave, texto, Icono }, i) => {
            const hecho = indice > i
            const actual = indice === i
            return (
              <li key={clave} className="flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors duration-300"
                style={{
                  backgroundColor: actual ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent',
                  color: actual ? 'var(--accent)' : hecho ? 'var(--text-secondary)' : 'var(--text-tertiary)',
                }}>
                <Icono className="h-3.5 w-3.5" />
                {texto}
              </li>
            )
          })}
        </ol>
      )}
      {!local && (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.7rem]" style={{ color: 'var(--text-tertiary)' }}>
          <Cloud className="h-3 w-3" /> Conexión cifrada · el archivo se borra del servidor de conversión en menos de 24 h
        </p>
      )}
    </div>
  )
}

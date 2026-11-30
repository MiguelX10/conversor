import { useRef, type ComponentType, type CSSProperties } from 'react'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { gsap, useGSAP, reducirMovimiento } from '../lib/gsap'

// Color por categoría (mismo tono en claro y oscuro; se usa con transparencia).
const COLOR_CATEGORIA: Record<string, string> = {
  'from-pdf': '#ef4444',
  'to-pdf': '#f97316',
  optimize: '#f59e0b',
  'image-convert': '#8b5cf6',
  'pdf-tools': '#10b981',
  'media-convert': '#ec4899',
  'document-convert': '#06b6d4',
  'ebook-convert': '#a855f7',
  'archive-convert': '#84cc16',
  'data-convert': '#3b82f6',
  'design-convert': '#eab308',
}

interface ToolCardProps {
  nombre: string
  descripcion: string
  entrada: string
  salida: string
  categoria: string
  Icono: ComponentType<{ className?: string; style?: CSSProperties }>
  seleccionada: boolean
  local: boolean
  onSelect: () => void
}

const etiqueta = (f: string) => (f === 'image' ? 'IMG' : f === 'video' ? 'VIDEO' : f.toUpperCase())

export default function ToolCard({ nombre, descripcion, entrada, salida, categoria, Icono, seleccionada, local, onSelect }: ToolCardProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const color = COLOR_CATEGORIA[categoria] ?? '#8b5cf6'

  // Inclinación 3D suave y brillo del borde que sigue al cursor.
  const { contextSafe } = useGSAP({ scope: ref })
  const alMover = contextSafe((e: React.PointerEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (!el || e.pointerType !== 'mouse' || reducirMovimiento()) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    gsap.to(el, { rotateY: (x - 0.5) * 8, rotateX: (0.5 - y) * 8, y: -4, transformPerspective: 700, duration: 0.4, ease: 'power2.out' })
    gsap.to(el.querySelector('[data-flecha]'), { x: 4, duration: 0.3 })
  })
  const alSalir = contextSafe(() => {
    const el = ref.current
    if (!el) return
    gsap.to(el, { rotateX: 0, rotateY: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.6)' })
    gsap.to(el.querySelector('[data-flecha]'), { x: 0, duration: 0.3 })
  })
  const alPresionar = contextSafe(() => {
    if (reducirMovimiento() || !ref.current) return
    gsap.fromTo(ref.current, { scale: 0.97 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' })
  })

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      onPointerMove={alMover}
      onPointerLeave={alSalir}
      onPointerDown={alPresionar}
      data-selected={seleccionada}
      aria-pressed={seleccionada}
      className="tool-card group flex h-full w-full flex-col rounded-2xl border p-4 text-left transition-colors duration-300 sm:p-5"
      style={{
        '--card-accent': color,
        backgroundColor: seleccionada ? `color-mix(in srgb, ${color} 9%, var(--bg-secondary))` : 'var(--bg-secondary)',
        borderColor: seleccionada ? `color-mix(in srgb, ${color} 55%, transparent)` : 'var(--border-primary)',
        boxShadow: seleccionada ? `0 12px 32px -20px ${color}` : 'var(--shadow-sm)',
      } as CSSProperties}
    >
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110"
          style={{ backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
        >
          <Icono className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[0.95rem] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {nombre}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[0.68rem] font-semibold tracking-wider" style={{ color: 'var(--text-tertiary)' }}>
            <span>{etiqueta(entrada)}</span>
            <ArrowRight data-flecha className="h-3 w-3" />
            <span style={{ color }}>{etiqueta(salida)}</span>
          </div>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-[0.82rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {descripcion}
      </p>
      {local && (
        <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[0.68rem] font-medium text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-3 w-3" />
          En tu navegador · sin límite
        </span>
      )}
    </button>
  )
}

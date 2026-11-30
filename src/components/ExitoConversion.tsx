import { useRef } from 'react'
import { RotateCcw } from 'lucide-react'
import { gsap, useGSAP, reducirMovimiento } from '../lib/gsap'

interface Props {
  formato: string
  cantidad: number
  onOtro: () => void
}

const COLORES = ['#8b5cf6', '#22d3ee', '#ec4899', '#10b981', '#f59e0b']

export default function ExitoConversion({ formato, cantidad, onOtro }: Props) {
  const raiz = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    if (reducirMovimiento()) return
    const q = gsap.utils.selector(raiz)
    const trazo = raiz.current!.querySelector<SVGPathElement>('[data-trazo]')!
    const largo = trazo.getTotalLength()
    gsap.set(trazo, { strokeDasharray: largo, strokeDashoffset: largo })

    const tl = gsap.timeline()
    tl.from(raiz.current, { y: 16, opacity: 0, duration: 0.5 })
      .from(q('[data-circulo]'), { scale: 0, duration: 0.6, ease: 'back.out(2.2)' }, '<0.05')
      .to(trazo, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, '<0.25')
      .to(q('[data-particula]'), {
        x: () => gsap.utils.random(-140, 140),
        y: () => gsap.utils.random(-110, 40),
        rotation: () => gsap.utils.random(-260, 260),
        opacity: 0,
        scale: () => gsap.utils.random(0.4, 1.2),
        duration: () => gsap.utils.random(0.8, 1.3),
        ease: 'power3.out',
        stagger: 0.008,
      }, '<')
      .from(q('[data-texto]'), { y: 10, opacity: 0, stagger: 0.08, duration: 0.5 }, '<0.1')
  }, { scope: raiz })

  return (
    <div ref={raiz} className="relative mt-8 overflow-hidden rounded-2xl border p-6 text-center sm:p-8"
      style={{ backgroundColor: 'color-mix(in srgb, #10b981 8%, var(--bg-secondary))', borderColor: 'color-mix(in srgb, #10b981 35%, transparent)' }}
      role="status" aria-live="polite">
      <div className="relative mx-auto h-16 w-16">
        <div aria-hidden className="absolute left-1/2 top-1/2">
          {Array.from({ length: 26 }, (_, i) => (
            <span key={i} data-particula className="absolute block h-2 w-2 rounded-sm"
              style={{ backgroundColor: COLORES[i % COLORES.length], opacity: reducirMovimiento() ? 0 : 1 }} />
          ))}
        </div>
        <div data-circulo className="relative grid h-16 w-16 place-items-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path data-trazo d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
      </div>
      <h3 data-texto className="mt-5 text-xl font-semibold tracking-tight sm:text-2xl" style={{ color: 'var(--text-primary)' }}>
        ¡Listo!
      </h3>
      <p data-texto className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
        {cantidad > 1 ? `Se descargaron ${cantidad} archivos.` : formato.toLowerCase() === 'zip' ? 'Tu .zip con todas las partes ya se descargó.' : `Tu archivo ${formato.toUpperCase()} ya se descargó.`} Revisa tu carpeta de Descargas.
      </p>
      <button data-texto type="button" onClick={onOtro} className="btn-ghost mt-6">
        <RotateCcw className="h-4 w-4" />
        Convertir otro archivo
      </button>
    </div>
  )
}

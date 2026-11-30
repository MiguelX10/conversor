import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

const CLIENTE = 'ca-pub-4494234136518544'

interface Props {
  /** ID del bloque creado en AdSense → Anuncios → Por bloque de anuncios. */
  slot?: string
  className?: string
}

/**
 * Bloque de anuncio adaptable. Si no hay `slot` no pinta nada: así nunca se
 * muestran espacios vacíos ni de prueba (AdSense los penaliza). Con los
 * "anuncios automáticos" de AdSense no hace falta ningún slot.
 */
export default function EspacioAnuncio({ slot, className = '' }: Props) {
  const ref = useRef<HTMLModElement>(null)

  useEffect(() => {
    if (!slot || !ref.current || ref.current.dataset.adsbygoogleStatus) return
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      /* bloqueador de anuncios o script aún sin cargar */
    }
  }, [slot])

  if (!slot) return null

  return (
    <aside className={`mx-auto w-full max-w-3xl ${className}`} aria-label="Publicidad">
      <p className="mb-1 text-center text-[0.65rem] uppercase tracking-[0.2em]" style={{ color: 'var(--text-tertiary)' }}>
        Publicidad
      </p>
      <ins
        ref={ref}
        className="adsbygoogle block min-h-[100px]"
        data-ad-client={CLIENTE}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  )
}

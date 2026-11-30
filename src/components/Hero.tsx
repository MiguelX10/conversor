import { useRef } from 'react'
import { ArrowRight, FileText, ShieldCheck, Sparkles, Upload, Zap } from 'lucide-react'
import { gsap, SplitText, useGSAP, reducirMovimiento } from '../lib/gsap'

interface HeroProps {
  totalFormatos: number
  totalLocales: number
  onElegirArchivo: () => void
  onVerHerramientas: () => void
}

// Pares que va mostrando la tarjeta animada "archivo.pdf → archivo.docx".
const DEMOS: Array<[string, string, string]> = [
  ['contrato', 'pdf', 'docx'],
  ['vacaciones', 'heic', 'jpg'],
  ['podcast', 'mp4', 'mp3'],
  ['reporte', 'xlsx', 'pdf'],
  ['libro', 'epub', 'pdf'],
  ['logo', 'svg', 'png'],
]

const FORMATOS_CINTA = ['PDF', 'DOCX', 'XLSX', 'PPTX', 'JPG', 'PNG', 'WEBP', 'HEIC', 'SVG', 'MP4', 'MP3', 'WAV', 'FLAC', 'MOV', 'EPUB', 'MOBI', 'ZIP', 'JSON', 'CSV', 'XML', 'TXT', 'ODT']

export default function Hero({ totalFormatos, totalLocales, onElegirArchivo, onVerHerramientas }: HeroProps) {
  const raiz = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(raiz)
      if (reducirMovimiento()) {
        gsap.set(q('[data-anim]'), { opacity: 1, y: 0 })
        return
      }

      // 1) Entrada: insignia, título letra por letra, texto, botones y datos.
      // El degradado no pasa a letras sueltas: la primera parte va letra por
      // letra y "en segundos." sube como bloque.
      const titulo = SplitText.create(q('[data-titulo-a]'), { type: 'words,chars', mask: 'words' })
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.from(q('[data-insignia]'), { y: 16, opacity: 0, duration: 0.8 })
        .from(titulo.chars, { yPercent: 110, duration: 1.1, stagger: 0.018 }, '<0.1')
        .from(q('[data-titulo-b]'), { yPercent: 110, duration: 1.1 }, '<0.35')
        .from(q('[data-sub]'), { y: 18, opacity: 0, duration: 0.9 }, '<0.35')
        .from(q('[data-cta] > *'), { y: 18, opacity: 0, stagger: 0.08, duration: 0.8 }, '<0.15')
        .from(q('[data-demo]'), { y: 40, opacity: 0, rotateX: -18, transformPerspective: 900, duration: 1.2 }, '<0.05')
        .from(q('[data-dato]'), { y: 14, opacity: 0, stagger: 0.07, duration: 0.7 }, '<0.3')

      // 2) Contadores que suben hasta su valor.
      q('[data-contar]').forEach((el) => {
        const meta = Number((el as HTMLElement).dataset.contar)
        const obj = { v: 0 }
        tl.to(obj, {
          v: meta,
          duration: 1.4,
          ease: 'power2.out',
          onUpdate: () => { el.textContent = String(Math.round(obj.v)) },
        }, '<')
      })

      // 3) Luces de fondo que respiran y siguen un poco al cursor.
      gsap.to(q('[data-luz]'), {
        scale: 'random(0.85, 1.2)',
        xPercent: 'random(-12, 12)',
        yPercent: 'random(-10, 10)',
        duration: 'random(6, 9)',
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        repeatRefresh: true,
      })
      const capa = q('[data-paralaje]')[0]
      const moverX = gsap.quickTo(capa, 'x', { duration: 1.2, ease: 'power3' })
      const moverY = gsap.quickTo(capa, 'y', { duration: 1.2, ease: 'power3' })
      const alMover = (e: PointerEvent) => {
        moverX((e.clientX / window.innerWidth - 0.5) * 40)
        moverY((e.clientY / window.innerHeight - 0.5) * 30)
      }
      window.addEventListener('pointermove', alMover)

      // 4) Tarjeta demo: cambia de archivo y formato en bucle.
      const nombre = q('[data-demo-nombre]')[0]
      const de = q('[data-demo-de]')[0]
      const a = q('[data-demo-a]')[0]
      const barra = q('[data-demo-barra]')[0]
      const listo = q('[data-demo-listo]')[0]
      const demo = gsap.timeline({ repeat: -1, delay: 1.6 })
      DEMOS.forEach(([n, f1, f2]) => {
        demo
          .set(barra, { scaleX: 0 })
          .set(listo, { opacity: 0, scale: 0.6 })
          .to([nombre, de, a], { opacity: 0, y: -8, duration: 0.25, stagger: 0.03, ease: 'power2.in' })
          .call(() => {
            nombre.textContent = `${n}.${f1}`
            de.textContent = f1.toUpperCase()
            a.textContent = f2.toUpperCase()
          })
          .fromTo([nombre, de, a], { y: 8 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.04 })
          .to(barra, { scaleX: 1, duration: 1.3, ease: 'power1.inOut' })
          .to(listo, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(3)' })
          .to({}, { duration: 1.1 })
      })

      // 5) Cinta infinita de formatos.
      const cinta = q('[data-cinta]')[0]
      gsap.to(cinta, { xPercent: -50, duration: 40, ease: 'none', repeat: -1 })

      return () => {
        window.removeEventListener('pointermove', alMover)
        titulo.revert()
      }
    },
    { scope: raiz },
  )

  return (
    <section ref={raiz} className="relative mb-14 sm:mb-20 pt-4 text-center" aria-labelledby="hero-titulo">
      {/* Luces de fondo */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[38rem] overflow-hidden">
        <div data-paralaje className="absolute inset-0">
          <div data-luz className="absolute left-[8%] top-16 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl" />
          <div data-luz className="absolute right-[6%] top-8 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl" />
          <div data-luz className="absolute left-1/2 top-56 h-64 w-[28rem] -translate-x-1/2 rounded-full bg-fuchsia-500/15 blur-3xl" />
        </div>
      </div>

      <div data-insignia data-anim className="chip mx-auto mb-6">
        <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
        <span>Nuevo: {totalLocales} herramientas trabajan sin subir tu archivo</span>
      </div>

      <h1
        id="hero-titulo"
        data-titulo
        className="mx-auto max-w-4xl text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl md:text-7xl"
        style={{ color: 'var(--text-primary)' }}
      >
        <span data-titulo-a>Convierte cualquier archivo</span>{' '}
        <span className="inline-block overflow-hidden pb-[0.12em] align-top">
          <span data-titulo-b className="text-gradient inline-block">en segundos.</span>
        </span>
      </h1>

      <p data-sub className="mx-auto mt-6 max-w-2xl text-base leading-relaxed sm:text-lg" style={{ color: 'var(--text-secondary)' }}>
        PDF, Word, imágenes, video, audio, eBooks y más de {totalFormatos} formatos. Sin instalar nada, sin marcas de agua y,
        cuando se puede, <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>sin que tu archivo salga de tu computadora</strong>.
      </p>

      <div data-cta className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button type="button" onClick={onElegirArchivo} className="btn-primary w-full sm:w-auto">
          <Upload className="h-4 w-4" />
          Elegir archivo
        </button>
        <button type="button" onClick={onVerHerramientas} className="btn-ghost w-full sm:w-auto">
          Ver todas las herramientas
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Tarjeta demo animada */}
      <div
        data-demo
        aria-hidden
        className="relative mx-auto mt-14 max-w-md overflow-hidden rounded-2xl border p-5 text-left grain"
        style={{ background: 'color-mix(in srgb, var(--bg-secondary) 85%, transparent)', borderColor: 'var(--border-primary)', boxShadow: 'var(--shadow-xl)', backdropFilter: 'blur(12px)' }}
      >
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p data-demo-nombre className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>contrato.pdf</p>
            <div className="mt-1 flex items-center gap-2 text-xs font-semibold tracking-wide">
              <span data-demo-de className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-violet-500">PDF</span>
              <ArrowRight className="h-3 w-3" style={{ color: 'var(--text-tertiary)' }} />
              <span data-demo-a className="rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-cyan-600 dark:text-cyan-400">DOCX</span>
            </div>
          </div>
          <div data-demo-listo className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-white opacity-0">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-tertiary)' }}>
          <div data-demo-barra className="h-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400" />
        </div>
      </div>

      {/* Datos */}
      <dl className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4">
        {[
          { valor: totalFormatos, sufijo: '+', etiqueta: 'formatos', icono: FileText },
          { valor: totalLocales, sufijo: '', etiqueta: 'en tu navegador', icono: ShieldCheck },
          { valor: 0, sufijo: '', etiqueta: 'marcas de agua', icono: Sparkles },
          { valor: 100, sufijo: '%', etiqueta: 'gratis', icono: Zap },
        ].map(({ valor, sufijo, etiqueta, icono: Icono }) => (
          <div data-dato key={etiqueta} className="flex flex-col items-center">
            <dt className="order-2 mt-1 flex items-center gap-1.5 text-xs sm:text-sm" style={{ color: 'var(--text-tertiary)' }}>
              <Icono className="h-3.5 w-3.5" />
              {etiqueta}
            </dt>
            <dd className="order-1 text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              <span data-contar={valor}>{valor}</span>
              {sufijo}
            </dd>
          </div>
        ))}
      </dl>

      {/* Cinta de formatos */}
      <div
        aria-hidden
        className="relative mt-14 overflow-hidden"
        style={{ maskImage: 'linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)' }}
      >
        <div data-cinta className="flex w-max gap-3">
          {[...FORMATOS_CINTA, ...FORMATOS_CINTA].map((f, i) => (
            <span key={i} className="chip font-mono text-xs tracking-wider">{f}</span>
          ))}
        </div>
      </div>
    </section>
  )
}

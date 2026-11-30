import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'

// Cierre de sesión por inactividad.
// - 30 min sin usar la app → se cierra la sesión.
// - Un minuto antes aparece "¿Sigues ahí?".
// - La última actividad se guarda en localStorage, así todas las pestañas
//   comparten el mismo reloj y se cierran a la vez. Si vuelves después de ese
//   tiempo (equipo dormido, pestaña congelada), también se cierra.

const LIMITE_MS = 30 * 60 * 1000
const AVISO_MS = 60 * 1000
const CLAVE = 'convertpro_ultima_actividad'
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

const leerUltima = () => Number(localStorage.getItem(CLAVE)) || Date.now()

export default function AvisoInactividad() {
  const { isRegistered, signOut } = useAuth()
  const [segundos, setSegundos] = useState<number | null>(null)
  const ultimoGuardado = useRef(0)
  // signOut cambia en cada render del proveedor; con una ref el efecto no se reinicia.
  const salir = useRef(signOut)
  salir.current = signOut

  const marcarActividad = useCallback(() => {
    const ahora = Date.now()
    // No escribir en cada movimiento: como mucho cada 5 s.
    if (ahora - ultimoGuardado.current < 5000) return
    ultimoGuardado.current = ahora
    localStorage.setItem(CLAVE, String(ahora))
    setSegundos(null)
  }, [])

  useEffect(() => {
    if (!isRegistered) return

    // Al entrar o volver: si ya pasó el límite, cerrar de inmediato.
    if (localStorage.getItem(CLAVE) && Date.now() - leerUltima() >= LIMITE_MS) {
      salir.current()
      return
    }
    localStorage.setItem(CLAVE, String(Date.now()))

    const revisar = () => {
      const inactivo = Date.now() - leerUltima()
      if (inactivo >= LIMITE_MS) {
        setSegundos(null)
        salir.current()
      } else if (inactivo >= LIMITE_MS - AVISO_MS) {
        setSegundos(Math.ceil((LIMITE_MS - inactivo) / 1000))
      } else {
        setSegundos(null)
      }
    }

    EVENTOS.forEach((e) => window.addEventListener(e, marcarActividad, { passive: true }))
    document.addEventListener('visibilitychange', revisar)
    window.addEventListener('storage', revisar) // otra pestaña registró actividad
    const reloj = window.setInterval(revisar, 1000)

    return () => {
      EVENTOS.forEach((e) => window.removeEventListener(e, marcarActividad))
      document.removeEventListener('visibilitychange', revisar)
      window.removeEventListener('storage', revisar)
      window.clearInterval(reloj)
    }
  }, [isRegistered, marcarActividad])

  if (!isRegistered || segundos === null) return null

  const seguir = () => {
    ultimoGuardado.current = 0
    marcarActividad()
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="inactividad-titulo">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-zinc-900 p-6 text-center text-white shadow-2xl">
        <h2 id="inactividad-titulo" className="text-xl font-semibold">¿Sigues ahí?</h2>
        <p className="mt-2 text-sm text-zinc-300">
          Por seguridad cerraremos tu sesión en <span className="font-semibold tabular-nums text-white">{segundos}s</span>.
        </p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => signOut()} className="flex-1 rounded-xl border border-white/15 px-4 py-2.5 text-sm hover:bg-white/5">
            Cerrar sesión
          </button>
          <button type="button" onClick={seguir} autoFocus className="flex-1 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium hover:bg-violet-500">
            Seguir aquí
          </button>
        </div>
      </div>
    </div>
  )
}

# Seguridad de ConvertPro

## Qué está protegido

### Llaves y servidor
- **La llave de CloudConvert vive solo en el servidor** (`CLOUDCONVERT_API_KEY`, sin prefijo `VITE_`). Todo lo que lleva `VITE_` termina en el JavaScript público.
- **Puente `/api`** (`api/jobs.ts`, `api/status.ts`): el navegador describe qué quiere y el servidor arma el job. Solo pasan las operaciones `convert`, `optimize`, `merge` y `split`, los formatos de una lista blanca, opciones conocidas con rangos y de 1 a 20 archivos.
- **Solo desde nuestro sitio**: se revisa la cabecera `Origin`.
- **Sesión verificada en el servidor**: el ID token de Firebase se valida con firma RS256, emisor, audiencia y caducidad (`api/_lib/sesion.ts`).
- **Límites**: 15 jobs cada 10 minutos por IP; al día, 20 por persona con sesión y 6 por IP sin sesión. Se guardan en memoria de cada instancia, así que frenan el abuso pero no son exactos.
- **Errores sin detalles internos**: lo que responde CloudConvert se registra en el servidor y el navegador solo recibe un mensaje genérico.
- **La llave tiene permisos mínimos**: solo `task.read` y `task.write`.

### Navegador
- **Conversión local** en 17 herramientas (PDF, imágenes, datos): el archivo nunca sale de la computadora.
- **CSP estricta** (`vercel.json`): sin scripts inline ni `eval`, con una lista cerrada de orígenes, `frame-ancestors 'none'` y `object-src 'none'`.
- **Cabeceras**: HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` y `Permissions-Policy` (sin cámara, micrófono, ubicación ni pagos).
- **Sin CDNs externos para el código**: Tailwind se compila y la fuente Inter se sirve desde el sitio.
- **XSS**: la vista previa es un modal de React; antes usaba `document.write` con el nombre del archivo.
- **SVG** se dibuja con `<img>`, que no ejecuta sus scripts.
- **JSON → CSV** protege contra inyección de fórmulas en Excel.
- **Descargas** solo desde `https://*.cloudconvert.com`, con el nombre de archivo limpio.
- **Tamaño máximo** aplicado por herramienta.

### Cuenta
- **Reglas de Firestore** (`firestore.rules`): cada persona solo lee y escribe su documento. Al crearlo no puede darse premium ni contadores. Después solo puede cambiar su nombre y su foto (PNG/JPG/WebP de hasta 60 KB). El resto de la base está cerrado.
- **Cierre por inactividad**: a los 30 minutos, con aviso "¿Sigues ahí?" un minuto antes, y todas las pestañas a la vez.
- **Limpieza al salir**: se borran el historial y la sesión de la pestaña.
- **Dependencias**: `npm audit` reporta 0 vulnerabilidades.

## Pendiente (lo haces tú)

| | Acción | Dónde |
|---|---|---|
| ✅ | Revocar la llave filtrada de CloudConvert | cloudconvert.com → API keys |
| ✅ | Llave nueva en `.env` y en Vercel (Production) | — |
| ✅ | `CLOUDCONVERT_API_KEY` también en **Preview** (probado: 201) | Vercel → Settings → Environment Variables |
| ✅ | Publicar las reglas de Firestore (antes eran `allow read, write: if true`: la base estaba abierta a cualquiera) | — |
| ✅ | apiKey de Firebase restringida a 5 sitios (conversor.logntools.com, conversor-3b620.firebaseapp.com, conversor-theta.vercel.app, la vista previa de la rama y localhost:5173) y a 5 APIs (Identity Toolkit, Token Service, Firestore, Firebase Installations, Firebase Management). Antes la aceptaba cualquier sitio y alguien intentó usarla con Geocoding | Google Cloud Console → Credenciales |
| ⬜ | (Opcional) Activar App Check con reCAPTCHA Enterprise | Firebase Console → App Check |
| ✅ | Verificación en dos pasos en Google, GitHub, Vercel y Namecheap | Cada servicio |
| ⬜ | Verificación en dos pasos en CloudConvert; en Namecheap, encender alertas de seguridad y Domain Lock | cloudconvert.com / Namecheap |

La llave vieja sigue en el historial de git, pero ya está revocada y no sirve.

## Reportar un problema

Escribe al dueño del repositorio. No abras un issue público con detalles de una falla.

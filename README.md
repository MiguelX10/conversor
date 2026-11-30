# ConvertPro

Conversor de archivos en línea: PDF, Office, imágenes, video, audio, eBooks y datos.

- **En el navegador** (gratis, sin límite y sin subir el archivo): unir y dividir PDF, PDF → JPG/TXT, JPG/PNG → PDF, TXT → PDF, conversión y optimización de imágenes, JSON → CSV y XML → JSON.
- **En el servidor** (CloudConvert, a través de `/api`): Office, video, audio, eBooks, HEIC/TIFF, archivos comprimidos y CAD.

## Arrancar en local

```bash
npm install
cp .env.example .env   # pon tu CLOUDCONVERT_API_KEY
npm run dev            # http://localhost:5173 (incluye /api)
```

`npm run build && npx vite preview` sirve la versión de producción con las mismas cabeceras de seguridad que Vercel.

## Estructura

| Ruta | Qué hace |
|---|---|
| `api/` | Funciones de Vercel: puente seguro a CloudConvert (`jobs`, `status`) |
| `src/services/conversionLocal.ts` | Conversiones en el navegador (pdf-lib, pdf.js, canvas) |
| `src/services/conversionApi.ts` | Cliente de `/api` |
| `src/components/Hero.tsx`, `ToolCard.tsx`, … | Interfaz con animaciones GSAP |
| `src/lib/gsap.ts` | Registro de GSAP y sus plugins |
| `firestore.rules` | Reglas de la base de datos |
| `vercel.json` | Cabeceras de seguridad y CSP |

## Seguridad

Ver [SECURITY.md](SECURITY.md).

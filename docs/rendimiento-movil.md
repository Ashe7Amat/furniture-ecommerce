# Rendimiento en móvil (28 oct 2026)

## Cómo se midió

- Lighthouse 12 en modo móvil (Moto G con 4G lenta y CPU 4x más lenta, lo que usa PageSpeed Insights),
  dos pasadas por página, sobre el build de `main` servido en local con el catálogo real de la API
  publicada (83 piezas). Desde el entorno de Claude no se llega a nave5barcelona.com ni a Supabase
  Storage, y PageSpeed Insights no tenía cupo ese día, así que las fotos de Supabase se sirven con el
  peso medio real de cada tipo: JPG 291 KB, WebP antigua 396 KB, `-full.webp` 153 KB, `-thumb.webp` 31 KB.
- Los pesos de las fotos salen de `storage.objects` (metadatos del bucket `imagenes`) y de
  `muebles.imagenes`, leídos en producción solo con SELECT.

## Resultado (mediana de dos pasadas)

| Página | Antes | Después |
|---|---|---|
| Portada | 76-95 puntos, LCP 2,7-3,9 s, 1.212 KB | 95-97, LCP 2,2-2,7 s, 745-923 KB |
| Catálogo | 84-87, LCP 3,8-3,9 s, 501 KB | 89, LCP 3,4-3,5 s, 402 KB |
| Ficha (pieza con foto antigua) | 81-82, LCP 4,4-4,6 s, 707 KB | 83-84, LCP 4,1 s, 609 KB |

Lo que cambia este PR:

1. **Caché** (`client/vercel.json`): Vercel servía todo con `max-age=0, must-revalidate`, también los
   archivos de `/assets` (llevan el hash del contenido en el nombre). Cada visita repetida volvía a
   preguntar por cada JS, CSS y foto. Ahora `/assets` se guarda un año (`immutable`) y `/img` y `/audio`
   un día, con otra semana de `stale-while-revalidate`. Lighthouse mide la primera visita, así que esta
   mejora no sale en la tabla: se nota al volver a la web o al pasar de una página a otra.
2. **Precarga de la foto del hero solo en la portada** (`client/index.html`): los `<link rel="preload">`
   fijos hacían que quien entraba por el catálogo o por una ficha (enlaces de Google, Wallapop o
   Instagram) descargara también la foto del hero (100 KB en el móvil) con prioridad alta. Ahora la
   precarga la pone un script de una línea solo si la ruta es `/`. Su hash está en la CSP; el test
   `cspVercel.test.js` falla si se cambia el script sin actualizarlo.
3. **Galería de la portada**: en el móvil pide la versión de 800 px de las dos fotos (61 y 121 KB en vez
   de 167 y 311 KB).

## Lo que más pesa y no se arregla con código: las fotos antiguas

Las tarjetas del catálogo piden la miniatura de 400 px de cada foto (H61), pero **50 de las 83 piezas**
tienen fotos subidas antes de las miniaturas (141 JPG de septiembre y 10 WebP del 6 de octubre). Para
esas, la tarjeta descarga la foto entera:

- Catálogo entero en el móvil: **16,3 MB** de portadas, de los que **15,2 MB** son esas 50 piezas
  (media 300 KB por foto, para pintarla a unos 300 px).
- Con miniaturas serían unos **2,7 MB** (las 33 piezas nuevas ya pesan 32 KB de media por tarjeta).

`server/scripts/miniaturasFotosAntiguas.js` (`npm run fotos:miniaturas`) las pasa al formato de hoy:
crea `<nombre>-thumb.webp` y `<nombre>-full.webp` con los mismos ajustes que una subida desde el panel y
cambia la URL en `muebles.imagenes`. No borra nada y guarda un JSON con las listas de antes y después de
cada mueble para poder volver atrás. Sin `--aplicar` solo simula. **Es un cambio en producción** (bucket
y tabla `muebles`): se ejecuta solo con el OK escrito de Ashe.

## Procedimiento en producción (lote WebP y activación de `VITE_WEBP_OPTIMIZADAS`)

> **Importante:** No ejecutar ni subir archivos al bucket de producción sin autorización explícita y sin haber pasado primero el `--dry-run`.

### 1. Requisitos previos (`server/.env`)

Asegúrate de tener configuradas en `server/.env` las credenciales de servicio de Supabase (nunca en `client/`):

```env
SUPABASE_URL=https://<tu-proyecto>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

### 2. Simulación sin cambios (`--dry-run`)

Lista las piezas y fotos afectadas sin descargar, subir ni modificar la base de datos:

```powershell
cd server
node scripts/miniaturasFotosAntiguas.js --dry-run
```

Revisa en consola el resumen (`Piezas revisadas`, `Piezas con fotos antiguas`, `Fotos antiguas por convertir`) y el fichero `server/scripts/miniaturas-simulacion-<timestamp>.json`.

### 3. Aplicar la conversión a `-thumb.webp` y `-full.webp`

Cuando el `--dry-run` sea correcto, ejecuta el lote real:

```powershell
cd server
node scripts/miniaturasFotosAntiguas.js --aplicar
```

- Genera `<nombre>-thumb.webp` (400 px) y `<nombre>-full.webp` (1600 px) en el bucket `imagenes`.
- Actualiza `muebles.imagenes` con las URLs `-full.webp` (las tarjetas usan `miniatura()` para pedir `-thumb.webp`).
- Conserva los originales en el bucket y guarda `server/scripts/miniaturas-aplicado-<timestamp>.json` con las URLs `antes` y `despues` para poder revertir si hace falta.

### 4. Variantes responsivas (`-400`/`-800`/`-1200.webp`) y `VITE_WEBP_OPTIMIZADAS=true`

Si quieres activar además `<picture>` con `srcset` (`400w`, `800w`, `1200w`) en `ProductCard` y `ProductDetail`:

1. Verifica que todas las fotos del bucket `imagenes/muebles` tengan sus variantes `-400.webp`, `-800.webp` y `-1200.webp` ejecutando el script de variantes desde `server/`:
   ```powershell
   cd server
   npm run images:optimize
   ```
   *(Comprueba antes en staging o sobre una muestra que ninguna pieza quede sin variantes `-400/-800/-1200.webp` para evitar 404 en el `srcset`.)*
2. En el entorno de build del cliente (Vercel → Project Settings → Environment Variables, o `client/.env.production`), añade:
   ```env
   VITE_WEBP_OPTIMIZADAS=true
   ```
3. Redespliega el frontend (`cd client; npm run build`) y verifica en DevTools → Network que `<picture>` carga las variantes `.webp` con código `200`.
4. **Rollback rápido:** cambia `VITE_WEBP_OPTIMIZADAS=false` (o elimina la variable) y vuelve a desplegar el cliente; para revertir `muebles.imagenes`, restaura la lista `antes` del archivo `miniaturas-aplicado-*.json`.

## Ideas que no entran aquí

- La ficha tarda en pintar la foto porque su URL llega con la API, después del JavaScript (LCP 4,1 s).
  Arreglarlo de verdad pide renderizar en el servidor (SSR), un cambio grande.
- `VITE_WEBP_OPTIMIZADAS` y `npm run images:optimize` (variantes -400/-800/-1200) no cubren por sí solas
  las fotos `-full.webp` subidas desde el panel ni las WebP antiguas si no se han generado sus variantes.
  Las miniaturas de `miniaturasFotosAntiguas.js` son el camino que ya usa el panel y funcionan sin
  necesidad de activar `VITE_WEBP_OPTIMIZADAS`.

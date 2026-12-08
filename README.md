# SGI EDAR · Sistema de gestión de calidad para depuradoras

Aplicación web (PWA) para el seguimiento de la calidad de una EDAR:
analíticas diarias con control automático frente al RD 509/1996, biología del fango
(filamentosos, microfauna y macroscopía con informe), tareas,
no conformidades (ISO 9001/14001 · 10.2), registro de accesos y módulos técnicos.

- **Arquitectura MVC** en JavaScript moderno (sin framework), compilada con Vite.
- **Firebase**: Authentication (correo + contraseña) y Cloud Firestore.
- **Roles**: administrador, supervisor y operador.
- **Marca blanca**: nombre de la instalación, líneas y límites configurables.
- **Carga de datos desde Excel**: una plantilla con una hoja por línea reparte cada día
  caudales, analíticas, energía y reactor por toda la aplicación (Operación → Carga de datos).
- **Calibraciones**: instrumentos por ámbito (laboratorio y líneas), calibraciones/verificaciones multipunto,
  criterio de aceptación, vencimientos, calendario, ficha imprimible, Excel e importación del programa anterior.
- **Mapa de colectores**: rutas sobre mapa (OpenStreetMap), pozos por estado, ficha con historial y fotos,
  alta de pozos pinchando en el mapa, importación KML y de fotos por carpetas, Excel e informe.
- **Inventario**: almacenes, stock con mínimos y caducidades, entradas/salidas/recuentos, avisos de pedido al
  supervisor y recepción, historial por artículo, Excel e importación del programa anterior.
  **Previsión**: con el consumo semanal y las unidades por caja de cada artículo calcula cuánto pedir hasta
  una semana del año (cuenta la semana actual entera, descuenta lo ya pedido) y crea los pedidos en cajas.
- **Procedimientos de laboratorio**: DBO₅, sólidos (SS/SD/SSV), V30, turbidez, cloro libre, sequedad y
  microbiología en un solo módulo, con pasos marcables, calculadoras e impresión en A4. El contenido está en
  `src/models/procedimientos/datos.js` (añadir uno = añadir un objeto).
- **Reactor biológico**: edad del fango, F/M, carga volúmica, TRH, recirculación, IVF, purga necesaria,
  cargas del decantador, simulador «¿qué pasa si…?», tendencias e informe imprimible.
- **Modo demostración**: sin `.env` funciona con datos de ejemplo en el navegador.

---

## 1. Probarla en tu ordenador

Necesitas [Node.js 20 o superior](https://nodejs.org).

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Sin `.env` arranca en **modo demostración**:
`admin@demo.es`, `supervisor@demo.es`, `operador@demo.es` — contraseña `demo1234`.

## 2. Conectar con Firebase

1. Crea un proyecto en https://console.firebase.google.com
2. **Authentication → Método de acceso →** activa *Correo electrónico/contraseña*.
3. **Firestore Database → Crear base de datos** (modo producción, región `europe-west1`).
4. **Configuración del proyecto → Tus apps → Web (</>)** → registra la app y copia la configuración.
5. Copia `.env.example` como `.env` y rellena los valores. **El `.env` no se sube a GitHub** (está en `.gitignore`).
6. Publica las reglas de seguridad y el índice:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add          # elige tu proyecto
   firebase deploy --only firestore
   ```
7. `npm run dev` → aparece el **asistente de primera instalación**: crea el administrador.

## 3. Publicar en GitHub Pages

1. Sube el proyecto a un repositorio de GitHub (rama `main`).
2. **Settings → Secrets and variables → Actions → New repository secret**: crea uno por cada
   variable del `.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, …).
3. **Settings → Pages → Source: GitHub Actions**.
4. Cada `git push` a `main` compila y publica en `https://<usuario>.github.io/<repositorio>/`.
5. En Firebase → **Authentication → Configuración → Dominios autorizados**, añade `<usuario>.github.io`.

## 4. Roles y permisos

| Acción | Operador | Supervisor | Admin |
|---|:-:|:-:|:-:|
| Ver panel, analíticas, biología, tareas, NC y módulos | ✓ | ✓ | ✓ |
| Registrar análisis biológicos (y editar los suyos) | ✓ | ✓ | ✓ |
| Editar o borrar cualquier análisis biológico | | ✓ | ✓ |
| Registrar analíticas (y corregir las suyas sin validar) | ✓ | ✓ | ✓ |
| Validar / editar cualquier analítica | | ✓ | ✓ |
| Completar sus tareas | ✓ | ✓ | ✓ |
| Crear, asignar y borrar tareas | | ✓ | ✓ |
| Abrir no conformidades | ✓ | ✓ | ✓ |
| Analizar, tratar y cerrar no conformidades | | ✓ | ✓ |
| Ver registro de accesos | | ✓ | ✓ |
| Usuarios, límites, líneas y ajustes · borrar analíticas | | | ✓ |

La interfaz oculta lo que cada rol no puede hacer, pero **la seguridad real está en
`firestore.rules`**: aunque alguien manipule la web, Firebase rechaza la operación.
Los permisos de pantalla están en `src/config/app.config.js` (`PERMISOS`).

## 5. Estructura (MVC)

```
src/
├─ main.js                 Arranque: servicios → sesión → login o aplicación
├─ config/                 app.config.js (roles, permisos, parámetros, módulos), routes.js, firebase.config.js
├─ core/                   Base MVC: Model, View, Controller, Router, Session, EventBus
├─ services/               Capa de datos intercambiable: Firestore o demo (misma interfaz)
├─ models/                 Datos y reglas de negocio (calidad.js = evaluación RD 509/1996)
│  └─ bio/                 Biología: catálogo de 30 filamentosos, motor de identificación,
│                          microfauna y diagnóstico, macroscopía, clave y tinciones
├─ views/                  Solo HTML y eventos de usuario
├─ controllers/            Une vista y modelo, comprueba permisos
├─ ui/                     Componentes: iconos, modal, avisos, gráficos
└─ styles/                 tokens.css (colores de marca), base, layout, components
public/
├─ modulos/                HTML de los módulos técnicos del SGI anterior
├─ icons/, manifest.webmanifest, sw.js (PWA)
firestore.rules            Seguridad por rol
.github/workflows/         Publicación automática en GitHub Pages
```

**Añadir una sección nueva:** crea `models/XModel.js`, `views/XView.js`,
`controllers/XController.js`, añade la ruta en `config/routes.js` y su permiso en
`config/app.config.js` (y en `firestore.rules` si usa una colección nueva).

**Cambiar la marca para otro cliente:** colores en `src/styles/tokens.css`,
nombre en `VITE_APP_NAME`, iconos en `public/icons/`.

## 6. Colecciones de Firestore

| Colección | Documento | Contenido |
|---|---|---|
| `config` | `publico`, `instalacion` | Nombre, líneas, límites de vertido |
| `usuarios` | `{uid}` | nombre, email, rol, activo |
| `analiticas` | `{linea}_{AAAA-MM-DD}` | entrada, salida, extra, caudal, firma y validación |
| `biologia` | auto | cabecera (IVF, SST, edad, F/M, OD), índice, filamentos, microfauna, macroscopía |
| `biologia/{id}/fotos` | auto | una foto por documento (JPEG comprimido) |
| `explotacion` | `{linea}_{AAAA-MM-DD}` | caudales, consumo eléctrico, reactor (SS, purga, recirculación, OD, V30, lecho de fangos) |
| `instrumentos` | auto | equipos de medición: TAG, magnitud, ámbito, frecuencia de revisión, umbral propio |
| `calibraciones` | auto | calibraciones y verificaciones con sus puntos patrón/lectura y resultado |
| `cal_config` | `umbrales` | criterio global de aceptación (apto / atención) |
| `colectores` | auto | rutas de colector (nombre, descripción, color) |
| `pozos` | auto | pozos de registro: nº, nombre, profundidad, estado, coordenadas |
| `pozo_registros` | auto | inspecciones, limpiezas, averías y reparaciones de cada pozo |
| `pozo_fotos` | auto | fotos de los registros (JPEG reducido, una por documento) |
| `almacenes` | auto | almacenes del inventario (nombre, orden) |
| `articulos` | auto | artículos: cantidad, mínimo, unidad, proveedor, referencia, caducidad… |
| `inv_movimientos` | auto | entradas, salidas, recuentos y altas/bajas de stock |
| `pedidos` | auto | avisos de pedido: pendiente → pedido → recibido |
| `reactor_param` | `{linea}` | volumen del reactor, edad del fango objetivo, superficie y altura del decantador |
| `cargas` | auto | registro de cada Excel cargado (quién, cuándo, qué cambió) |
| `tareas` | auto | título, asignado, prioridad, vence, estado |
| `no_conformidades` | auto | código NC-AAAA-NNN, causa, acción, eficacia, historial |
| `accesos` | auto | quién, cuándo, dispositivo (solo añadir) |

## 7. Plantilla de datos diarios (Excel)

- En la app: **Operación → Carga de datos → Descargar plantilla**. Se genera con las líneas
  configuradas en Ajustes (una hoja por línea, todas las fechas del año).
- Desde la terminal: `node scripts/generar-plantilla.mjs "EDARi:edari,EDARu:edaru" 2026 "EDAR" plantilla.xlsx`
- Al cargar, la app enseña una vista previa (nuevo / cambia / sin cambios) antes de escribir nada.
  Las celdas vacías no borran datos. Volver a cargar el mismo archivo no duplica nada.
- También admite la `plantilla_datos_unificada.xlsx` del SGI anterior (cabeceras con sufijo EDARi/EDARu).

## Nueva instalación o nuevo cliente

La versión base está marcada en GitHub con la etiqueta **v1.0-base**. Para cada planta nueva:

1. **Código:** en GitHub, desde el repositorio plantilla → **Use this template** → crea un repositorio nuevo (por ejemplo `sgi-edar-cliente`).
2. **Base de datos:** crea un proyecto **nuevo** en Firebase (nunca compartas el de otra planta). Activa Authentication (correo/contraseña) y Firestore, y publica `firestore.rules`.
3. **Claves:** copia las claves del proyecto nuevo en *Settings → Secrets and variables → Actions* del repositorio nuevo (los mismos nombres que en `.env.example`). Activa GitHub Pages con «GitHub Actions».
4. **Primer arranque:** al abrir la web, el asistente de instalación crea el administrador. Después, en **Ajustes**, pon nombre, titular, líneas y límites de vertido; en **Apariencia**, logo y colores.

## Copia de seguridad y restablecer

En **Ajustes → Copia de seguridad y restablecer** (solo administrador):

- **Descargar copia:** todos los datos en un `.json` (guárdalo fuera de la carpeta del programa y nunca en GitHub).
- **Restaurar desde copia:** recupera los apartados que elijas; opcionalmente también la configuración.
- **Restablecer datos:** borra los apartados que marques para empezar de cero. Los usuarios, la configuración y el registro de accesos nunca se borran.

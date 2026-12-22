# GeoReporte - Registro de Incidencias Urbanas (Examen Transversal)

Ramo: Desarrollo de Aplicaciones Móviles\
Sección: 50\
Profesor: Vicente Zapata\
Alumno: Johhan Urrutia L.\
Evaluación: Examen Transversal\
Consigna: Aplicación móvil híbrida hecha con Ionic, Angular y Capacitor para que una municipalidad permita a vecinos e inspectores en terreno registrar, consultar, filtrar y gestionar incidencias urbanas (baches, luminarias apagadas, microbasurales, señalética dañada o fugas de agua), con foto, ubicación GPS, dirección y clima, funcionando incluso sin conexión.

## Ejecución

Se requiere Node.js 24 o superior.

```powershell
npm install
ionic serve
```

Luego abrir en el navegador: http://localhost:8100 y aceptar los permisos de cámara y ubicación.

Para ejecutarla en un emulador de Android:

```powershell
ionic build
npx cap sync android
npx cap run android
```

## API de reportes

Los reportes se guardan en MockAPI, que es gratuito. Se debe crear un proyecto en https://mockapi.io con un recurso llamado `reportes` y copiar su URL en `apiUrl` dentro de `src/environments/environment.ts` y `environment.prod.ts`. Sin esa URL la app funciona igual, pero los reportes quedan en el teléfono como pendientes de envío. La dirección se obtiene de OpenStreetMap Nominatim y el clima de Open-Meteo, que no requieren configuración.

## Pruebas

```powershell
npm run test:unit
npm run test:e2e
```

Las pruebas unitarias cubren la cámara, el GPS, la vibración, los servicios HTTP, la sincronización offline y el formulario. Las pruebas e2e usan Playwright, por lo que la primera vez se debe ejecutar `npx playwright install chromium`.

## Estructura

```
src/app
├── models        Interfaces del reporte y DTOs de las APIs
├── paginas       Pestañas, lista de reportes, formulario, detalle y resumen
└── services      Periféricos, red, caché offline, APIs HTTP e interceptor
src/environments  URLs de las APIs
src/global.scss   Variables de diseño y estilos comunes
android           Proyecto nativo Android con permisos en AndroidManifest.xml
ios               Proyecto nativo iOS con permisos en Info.plist
e2e               Pruebas de extremo a extremo con Playwright
```

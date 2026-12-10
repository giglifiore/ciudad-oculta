# CIUDAD OCULTA — MVP 0.1

Aplicación web inicial con HTML, CSS y JavaScript, desplegable en Vercel y conectada a Firebase Authentication + Cloud Firestore.

## Qué incluye esta entrega

- Registro e inicio de sesión por correo/contraseña.
- Creación de un personaje por cuenta.
- Saldo inicial de $0.
- Perfil, nivel, XP, distrito y reputación.
- Catálogo inicial de trabajos.
- Inicio y finalización de jornadas.
- Pago calculado en el servidor según tiempo transcurrido (mínimo 1 minuto; máximo 4 horas pagadas por jornada).
- Ledger financiero básico.
- Eventos privados del jugador.
- API protegida con Firebase Admin y token de Firebase Authentication.

Esta es una primera versión funcional de los fundamentos. Todavía NO incluye mercado entre jugadores, inventario, negocios, delitos, evidencias, investigaciones, policía ni mapa interactivo. Esos módulos deben construirse sobre el motor de eventos y el ledger ya establecidos.

## Abrir la interfaz localmente sin instalar programas

1. En `public/`, copia `firebase-config.example.js` y renombra la copia a `firebase-config.js`.
2. Completa los datos web de Firebase y `apiBaseUrl` con la URL HTTPS del proyecto desplegado en Vercel.
3. Abre `public/index.html` con doble clic.
4. El navegador necesita conexión a Internet para cargar Firebase y comunicarse con Vercel.

La interfaz usa scripts clásicos para que el HTML/CSS/JavaScript pueda abrirse con `file://`. Las operaciones del juego se ejecutan en las API de Vercel, no en la PC local. Por eso el backend debe estar desplegado y tener configurada la variable `FIREBASE_SERVICE_ACCOUNT_JSON`. Las API incluyen CORS para peticiones desde el archivo local y siguen verificando el Firebase ID token.

Si Vercel aún no está desplegado, podrás comprobar la presentación, pero no completar registro/perfil/empleos contra el backend.

## 1. Crear proyecto Firebase

1. Entra en https://console.firebase.google.com/
2. Crea un proyecto.
3. Agrega una aplicación web.
4. Copia la configuración web.
5. En Authentication > Sign-in method, activa Email/Password.
6. En Firestore Database, crea la base de datos.
7. Publica las reglas del archivo `firestore.rules`.

## 2. Configurar la aplicación web

En `public/`, duplica `firebase-config.example.js` y nombra la copia `firebase-config.js`. Completa también `apiBaseUrl` con la URL HTTPS del despliegue Vercel.

Completa:
- apiKey
- authDomain
- projectId
- storageBucket
- messagingSenderId
- appId

No subas archivos de claves privadas al frontend.

## 3. Crear credencial de servidor Firebase

En Firebase Console:
1. Abre Project settings > Service accounts.
2. Genera una clave privada para una cuenta de servicio.
3. Conserva el JSON de forma segura.

En Vercel > Project > Settings > Environment Variables agrega:

`FIREBASE_SERVICE_ACCOUNT_JSON`

Como valor, pega el JSON completo de la cuenta de servicio en una sola variable. No lo coloques en ningún archivo dentro de `public/` ni en GitHub.

## 4. Desplegar en Vercel

1. Sube el contenido de esta carpeta a un repositorio privado de GitHub.
2. En https://vercel.com/ importa el repositorio.
3. Framework Preset: Other.
4. Build Command: dejar vacío.
5. Output Directory: `public`.
6. Install Command: `npm install`.
7. Agrega `FIREBASE_SERVICE_ACCOUNT_JSON` en Environment Variables.
8. Despliega.

Vercel servirá los archivos estáticos de `public` y las rutas `/api/...` como funciones Node.

## 5. Verificación inicial

- Abre la URL de Vercel.
- Crea una cuenta.
- Crea un personaje.
- Comprueba que el saldo sea $0.
- Inicia una jornada.
- Espera al menos un minuto.
- Finaliza la jornada.
- Comprueba el pago y el evento de actividad.

## 6. Índice de Firestore

La consulta de eventos usa:
- Collection: `events`
- Fields: `ownerUid` Ascending, `createdAt` Descending

Si Firestore solicita crear un índice compuesto, utiliza el enlace que aparece en el error de consola.

## 7. Consideraciones de seguridad y costos

- Las reglas del cliente bloquean todo acceso directo a Firestore. La API usa Admin SDK y verifica el token de Firebase.
- Mantén la clave de servicio solo en variables de entorno de Vercel.
- No habilites escrituras directas desde el navegador.
- Configura alertas de presupuesto en Firebase/Google Cloud.
- Vercel Hobby y Firebase Spark tienen límites y condiciones de uso. Revisa los planes vigentes antes de abrir el juego públicamente o monetizarlo.
- Para un mundo persistente de mayor escala se necesitará un procesador programado fiable, idempotencia, monitoreo y controles contra abuso.

## 8. Estructura

- `public/`: interfaz web.
- `api/`: endpoints serverless.
- `api/_lib/`: autenticación, Firebase Admin y reglas compartidas.
- `firestore.rules`: reglas de acceso.

## Nota sobre pagos

El pago se calcula con el tiempo medido por el servidor, nunca con minutos enviados por el navegador. Cada sesión se procesa dentro de una transacción de Firestore para impedir que se cobre dos veces.

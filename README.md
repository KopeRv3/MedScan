# MedScan

Aplicación web de identificación médica mediante códigos QR. Una pulsera física
lleva un código QR único; al escanearlo con la cámara de un teléfono se abre
directamente la ficha de emergencia de la persona, sin necesidad de instalar
nada ni de iniciar sesión.

MedScan **registra, administra y consulta** información médica declarada. No
diagnostica, no recomienda tratamientos y no mide signos vitales.

---

## Tabla de contenidos

1. [Qué hace el sistema](#1-qué-hace-el-sistema)
2. [Tecnologías y por qué](#2-tecnologías-y-por-qué)
3. [Estructura del proyecto](#3-estructura-del-proyecto)
4. [Modelo de datos](#4-modelo-de-datos)
5. [Flujo de funcionamiento del QR](#5-flujo-de-funcionamiento-del-qr)
6. [Puesta en marcha local](#6-puesta-en-marcha-local)
7. [Probar el QR desde un teléfono](#7-probar-el-qr-desde-un-teléfono)
8. [Pruebas](#8-pruebas)
9. [Seguridad y privacidad](#9-seguridad-y-privacidad)
10. [Migrar a producción](#10-migrar-a-producción)
11. [Alcance: lo que este sistema no hace](#11-alcance-lo-que-este-sistema-no-hace)

---

## 1. Qué hace el sistema

Tiene dos funciones, deliberadamente separadas:

**Administración** (requiere sesión). Personal autorizado crea, consulta, edita
y busca perfiles médicos. Cada perfil genera su código QR, que se puede
descargar en PNG o SVG para imprimir en la pulsera.

**Consulta de emergencia** (pública, sin sesión). Quien escanea el QR ve una
página móvil con la información autorizada: nombre, grupo sanguíneo,
enfermedades crónicas, alergias —destacadas visualmente—, medicamentos con
dosis y contactos de emergencia con teléfonos marcables con un toque.

### Regla central sobre los datos ausentes

Un campo sin informar se muestra como **«No registrado»**. Nunca se sustituye
por un valor por defecto.

Esta distinción no es un detalle de presentación: un campo vacío significa *no
se ha declarado*, no *no existe*. Mostrar «Sin alergias» cuando nadie ha
declarado alergias sería una afirmación clínica falsa. Por eso la interfaz
advierte explícitamente de que la ausencia de datos no confirma nada, y ningún
campo clínico tiene valor inicial en la base de datos ni en el formulario.

---

## 2. Tecnologías y por qué

| Capa | Elección | Justificación |
|---|---|---|
| Framework | **Next.js 16** (App Router) + **TypeScript** | Un solo proyecto cubre frontend y backend. La vista de emergencia se renderiza en el servidor: llega como HTML listo, lo que importa en un teléfono con mala señal. |
| Estilos | **Tailwind CSS 4** | Interfaz responsive sin CSS artesanal. |
| Base de datos | **Prisma ORM** + **SQLite** en desarrollo | Cero instalación, un archivo, funciona sin conexión. El esquema es portable a PostgreSQL. |
| Generación QR | **`qrcode`** | Generación 100 % nativa en el servidor. Exporta PNG y SVG. **Sin servicios externos.** |
| Validación | **Zod** | Un único esquema valida en cliente y servidor. |
| Autenticación | Sesión propia: **scrypt** + cookie httpOnly firmada con HMAC | Sin dependencias externas ni costos. |
| Criptografía | **`node:crypto`** y **Web Crypto** | Incluidos en Node.js. Evita módulos nativos que fallan al compilar en Windows. |

**No se usa ningún servicio de pago ni API externa.** El código QR se genera
dentro de la aplicación, como exige el requisito de no depender de herramientas
ni páginas web de terceros.

---

## 3. Estructura del proyecto

```
MedScan/
├── prisma/
│   ├── schema.prisma              Modelo de datos
│   ├── seed.ts                    Datos FICTICIOS de prueba
│   └── dev.db                     Base SQLite (no se versiona)
├── scripts/
│   ├── test-validation.ts         Pruebas de la capa de validación
│   ├── test-e2e.ts                Pruebas de aceptación con navegador real
│   └── mint-session.ts            Utilidad de desarrollo: emite una cookie de sesión
├── src/
│   ├── app/
│   │   ├── layout.tsx             Layout raíz, tipografía, metadatos
│   │   ├── page.tsx               Portada pública
│   │   ├── login/                 Acceso de administradores
│   │   ├── admin/
│   │   │   ├── layout.tsx         Cabecera y guard de sesión
│   │   │   ├── page.tsx           Listado con búsqueda
│   │   │   └── perfiles/
│   │   │       ├── ProfileForm.tsx    Formulario (crear y editar)
│   │   │       ├── actions.ts         Server Actions con autorización
│   │   │       ├── nuevo/page.tsx
│   │   │       └── [id]/page.tsx      Panel: edición + QR + acciones de riesgo
│   │   ├── emergencia/[token]/    VISTA PÚBLICA (sin login)
│   │   └── api/perfiles/[id]/qr/  Descarga del QR en PNG y SVG
│   ├── components/                UI reutilizable y logotipo
│   ├── lib/
│   │   ├── crypto.ts              scrypt, tokens, hashing de visitante
│   │   ├── session.ts             Firma y verificación de sesión
│   │   ├── auth.ts                Autorización por rol y propiedad
│   │   ├── audit.ts               Registro y límite de accesos
│   │   ├── qr.ts                  Generación de QR y URL de emergencia
│   │   ├── validation.ts          Esquemas Zod
│   │   ├── presentation.ts        Formato de datos y «No registrado»
│   │   └── db.ts                  Cliente Prisma singleton
│   └── proxy.ts                   Protección temprana de /admin
├── .env.example                   Plantilla de configuración
└── README.md
```

---

## 4. Modelo de datos

Tablas relacionadas, no un campo de texto único. Todas las relaciones se
eliminan en cascada al borrar un perfil.

| Tabla | Contenido | Notas |
|---|---|---|
| `User` | Administradores | `email` único, `passwordHash` (scrypt), `role`: `ADMIN` o `OPERATOR` |
| `Profile` | Perfil médico | `publicToken` **único** (va en el QR), `internalCode` **único** (legible, nunca en el QR), `fullName`, `birthDate?`, `bloodType?`, `emergencyNotes?`, `isActive`, `tokenRevokedAt?`, `ownerId` |
| `ChronicCondition` | Enfermedades | `name`, `notes?` |
| `Medication` | Medicamentos | `name`, **`dose` obligatoria**, `frequency?`, `notes?` |
| `Allergy` | Alergias | `substance`, `severity?`, `reaction?` |
| `EmergencyContact` | Contactos | `name`, `relationship`, `phone`, `isPrimary` |
| `EmergencyAccessLog` | Trazabilidad | `result`, `requesterHash?` (hash de IP+agente, no los valores en claro) |

### Portabilidad entre SQLite y PostgreSQL

El esquema **no usa `enum`**, porque SQLite no los soporta. Los campos
categóricos (grupo sanguíneo, rol, severidad) son `String` validados con Zod.
Gracias a esto, migrar a PostgreSQL consiste en cambiar una línea.

### Limitaciones de la configuración local

SQLite guarda todo en un archivo (`prisma/dev.db`) y no admite escrituras
concurrentes intensas. Es ideal para desarrollo y para la demostración en aula,
pero **no** para producción con varios usuarios simultáneos. Ver
[Migrar a producción](#10-migrar-a-producción).

---

## 5. Flujo de funcionamiento del QR

```
1. El administrador crea un perfil
        ↓
2. El servidor genera un publicToken aleatorio de 24 bytes (32 caracteres)
   y un internalCode legible (ej. MED-4F2A9C)
        ↓
3. Se construye la URL:  {APP_BASE_URL}/emergencia/{publicToken}
        ↓
4. El servidor genera el QR con `qrcode` y ofrece descarga PNG / SVG
        ↓
5. El QR se imprime y se integra en la pulsera física
        ↓
6. Al escanear: GET /emergencia/{publicToken}
        ↓
7. El servidor verifica, en este orden:
     · ¿el formato del token es válido?      → si no, «no disponible»
     · ¿el perfil existe?                    → si no, «no disponible»
     · ¿el token fue revocado?               → si sí, «no disponible»
     · ¿el perfil está habilitado?           → si no, «no disponible»
     · ¿se superó el límite de consultas?    → si sí, «no disponible»
        ↓
8. Se registra el acceso y se renderiza la ficha con consulta de
   campos explícitos
```

**El código QR contiene únicamente una URL.** No incluye nombre, enfermedades,
medicamentos ni ningún otro dato médico. Quien fotografíe la pulsera obtiene un
enlace, no información clínica.

Los cuatro motivos de rechazo producen **exactamente la misma página**. Si se
distinguieran, cualquiera podría averiguar qué identificadores corresponden a
personas reales probando valores al azar.

---

## 6. Puesta en marcha local

### Requisitos

- Node.js 20 o superior (probado con v24)
- npm

### Pasos

```powershell
# 1. Instalar dependencias
npm install

# 2. Crear el archivo de configuración a partir de la plantilla
Copy-Item .env.example .env
```

Edita `.env` y genera un secreto real para `SESSION_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Copia el valor obtenido en `SESSION_SECRET="..."`.

```powershell
# 3. Crear la base de datos
npx prisma db push

# 4. Cargar los datos FICTICIOS de prueba
npm run db:seed

# 5. Arrancar la aplicación
npm run dev
```

Abre <http://localhost:3000>.

### Credenciales de prueba

El `seed` crea dos cuentas con datos ficticios:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@medscan.test` | `MedScan2026Demo` |
| Operador | `operador@medscan.test` | `MedScan2026Demo` |

> Estas credenciales son de desarrollo y están en el script de `seed`, que
> **no debe ejecutarse en producción**.

### Comandos disponibles

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en <http://localhost:3000> |
| `npm run build` | Compilación de producción |
| `npm start` | Sirve la compilación de producción |
| `npm run lint` | Análisis estático con ESLint |
| `npm run db:push` | Sincroniza el esquema con la base de datos |
| `npm run db:seed` | Carga los datos ficticios de prueba |
| `npm run db:studio` | Interfaz visual para explorar la base de datos |
| `npm test` | Ejecuta todas las pruebas |
| `npm run test:validation` | Solo las pruebas de validación |
| `npm run test:e2e` | Solo las pruebas de aceptación (requiere el servidor activo) |

---

## 7. Probar el QR desde un teléfono

Este punto es importante y conviene entenderlo antes de imprimir nada.

**El QR contiene una URL. Si esa URL apunta a `localhost`, solo funcionará en
tu propia computadora.** Un teléfono no puede resolver `localhost` porque para
él «localhost» es él mismo.

### Opción A — Misma red WiFi (recomendada para la demostración)

1. Averigua la IP de tu computadora en la red local:

   ```powershell
   ipconfig
   ```

   Busca la dirección IPv4 de tu adaptador WiFi (por ejemplo `192.168.1.50`).

2. Edita `.env`:

   ```
   APP_BASE_URL="http://192.168.1.50:3000"
   ```

3. Reinicia el servidor y **regenera los códigos QR** (los que ya habías
   descargado seguían apuntando a `localhost`).

4. En el teléfono, conectado a la misma red WiFi, escanea el QR con la cámara.

> Si no carga, comprueba que el Firewall de Windows permita conexiones entrantes
> al puerto 3000.

### Opción B — Túnel público

Con un túnel (por ejemplo `ngrok http 3000`) obtienes una URL HTTPS accesible
desde cualquier teléfono con datos móviles. Útil para una demostración fuera de
la red local. Ten en cuenta que **la ficha queda temporalmente expuesta en
Internet**, así que úsalo solo con datos ficticios.

> El panel de administración avisa en pantalla cuando `APP_BASE_URL` sigue
> apuntando a `localhost`, para que no imprimas una pulsera con un enlace
> inservible.

---

## 8. Pruebas

El proyecto incluye dos suites, ambas ejecutables con `npm test`.

### Pruebas de validación (28 comprobaciones)

Verifican la capa de validación en aislamiento: campos obligatorios, formato de
teléfonos, fechas imposibles como el 30 de febrero, rechazo de valores médicos
inventados y —sobre todo— que **ningún campo clínico recibe un valor por
defecto**.

```powershell
npm run test:validation
```

### Pruebas de aceptación (71 comprobaciones)

Se ejecutan contra la aplicación real con un **navegador real** (Playwright) y
comprueban el efecto observable de cada operación, en la interfaz y en la base
de datos. Requieren el servidor activo:

```powershell
npm run dev          # en una terminal
npm run test:e2e     # en otra
```

Cubren los doce criterios de aceptación:

| # | Criterio | Dónde se comprueba |
|---|---|---|
| 1 | Registrar un perfil con sus datos | PRUEBA 1 — alta completa con listas dinámicas |
| 2 | Agregar y modificar enfermedades, medicamentos, dosis, alergias y contactos | PRUEBA 2 y 7 — edición y verificación en base de datos |
| 3 | Identificador único y QR generado internamente | PRUEBA 3 — token de 32 caracteres, sin duplicados |
| 4 | Descarga del QR en formato apto para impresión | PRUEBA 4 — PNG de 1023×1023 px y SVG vectorial |
| 5 | El QR abre la vista correcta | PRUEBA 5 y 6 — navegación al enlace real |
| 6 | Funciona en móvil sin iniciar sesión | PRUEBA 5 y 6 — viewport de 390 px, contexto limpio |
| 7 | Muestra los datos actualizados | PRUEBA 2 y 7 — tras editar, la vista pública refleja el cambio |
| 8 | Los datos no registrados se identifican | PRUEBA 8 — «No registrado», sin afirmaciones falsas |
| 9 | Los visitantes no pueden modificar perfiles | PRUEBA 9 y 9b — anónimo rechazado; operador aislado |
| 10 | Los enlaces inválidos o deshabilitados avisan | PRUEBA 10 — mensaje idéntico en todos los casos |
| 11 | El QR no expone datos médicos | PRUEBA 11 — inspección del contenido del QR |
| 12 | Pruebas con datos ficticios y resultados documentados | Todo el conjunto |

Además se comprueba que la vista pública no desborda horizontalmente en un
teléfono, que no ofrece ningún camino hacia la administración y que revocar un
enlace corta el acceso de inmediato.

### Utilidad de desarrollo

`scripts/mint-session.ts` emite una cookie de sesión válida sin pasar por el
formulario. Sirve para inspeccionar rutas protegidas con `curl`:

```powershell
npx tsx scripts/mint-session.ts admin@medscan.test
```

---

## 9. Seguridad y privacidad

### Riesgo principal: la consulta de emergencia no requiere autenticación

Es una decisión de diseño inherente al producto. En una emergencia real, nadie
va a crear una cuenta para leer una pulsera. Exigir inicio de sesión haría el
sistema inútil precisamente cuando más se necesita.

**El enlace del QR es, en la práctica, la llave de acceso.** Quien lo tenga ve
la información de emergencia. Por eso se aplican estas medidas:

| Medida | Implementación |
|---|---|
| Token no adivinable | 24 bytes de `crypto.randomBytes` → 192 bits de entropía. No es secuencial ni derivable. |
| Sin datos médicos en el QR | El QR codifica solo una URL. Verificado por prueba automatizada. |
| Exposición mínima | La vista pública consulta **campos explícitos**; nunca hace `SELECT *`. Añadir un campo nuevo al modelo no lo expone por descuido. |
| Revocación inmediata | «Regenerar enlace» invalida el token al instante. Es la respuesta a una pulsera perdida. |
| Deshabilitar sin borrar | `isActive = false` corta el acceso conservando los datos. |
| Límite de consultas | 30 aperturas por enlace cada 10 minutos (configurable). Encarece la enumeración por fuerza bruta. |
| Trazabilidad | Cada acceso se registra con un **hash** de IP y agente de usuario, nunca los valores en claro. Permite detectar un enlace filtrado. |
| Sin indexación | `robots: noindex, nofollow` en toda la aplicación. Un token en un buscador quedaría publicado de forma permanente. |
| Sin caché | La vista de emergencia se renderiza en cada petición. Una copia cacheada en un proxy mostraría la ficha de una persona a quien abriera después el enlace de otra. |
| Mensajes indistinguibles | Token inexistente, revocado y deshabilitado producen la misma página. |
| Sin rutas de fuga | La vista pública no enlaza a la administración ni revela el código interno del perfil. |

### Protección de la administración

- **Autorización en el servidor, no en la interfaz.** Ocultar un botón no es
  seguridad: una Server Action es invocable directamente. Cada operación que
  modifica datos vuelve a comprobar la sesión y la propiedad del perfil.
- **Condición de autorización dentro de la escritura.** Las actualizaciones usan
  `updateMany` con el filtro de propietario, de modo que la comprobación viaja
  con el `UPDATE` y no depende de un chequeo previo.
- **Aislamiento por rol.** Un `OPERATOR` solo ve y administra los perfiles que
  creó; un `ADMIN` administra todos. El filtro se aplica **en la consulta a la
  base de datos**, no en la vista.
- **404 en lugar de 403.** No distinguir «no existe» de «no autorizado» evita
  que un operador deduzca qué identificadores existen.

### Credenciales y secretos

- Contraseñas con **scrypt** (N=16384), almacenadas con su salt y sus parámetros
  para poder endurecerlos en el futuro sin invalidar las existentes.
- Verificación en **tiempo constante** (`timingSafeEqual`).
- **Mensaje de error idéntico** ante correo inexistente o contraseña incorrecta,
  y verificación contra un hash señuelo cuando el usuario no existe, para que el
  tiempo de respuesta tampoco lo revele.
- Sesión en cookie **httpOnly**, `sameSite=lax`, `secure` en producción, firmada
  con HMAC-SHA256. El token no contiene datos médicos.
- El rol y el estado de la cuenta se **releen de la base de datos** en cada
  petición: desactivar una cuenta surte efecto de inmediato.
- `.env` está en `.gitignore`. Solo se versiona `.env.example`, con valores de
  ejemplo. **Nunca se guardan datos médicos reales en el repositorio.**

### Limitaciones conocidas y honestas

Este prototipo **no** implementa, y conviene tenerlo presente:

- **HTTPS**: en local se sirve por HTTP. En producción es obligatorio y la
  plataforma de despliegue debe aportarlo (Vercel lo hace por defecto).
- **Límite de consultas en base de datos**: es correcto en un despliegue sin
  servidor (un contador en memoria sería evadible por instancia), pero añade una
  consulta por acceso. Con mucho tráfico convendría un almacén dedicado.
- **Sin recuperación de contraseña**: las cuentas se gestionan directamente en
  la base de datos.
- **Sin segundo factor** para las cuentas administrativas.
- **Sin cifrado a nivel de campo**: los datos médicos se guardan en claro en la
  base de datos. El cifrado en reposo depende del proveedor de alojamiento.

**No se afirma que MedScan cumpla ninguna certificación ni normativa** (por
ejemplo HIPAA o GDPR) porque no se ha auditado. Antes de usarlo con datos de
personas reales habría que realizar una evaluación de protección de datos y
consultar la normativa aplicable en la jurisdicción correspondiente.

---

## 10. Migrar a producción

### De SQLite a PostgreSQL

**Paso 1.** Cambia el proveedor en `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"   // antes: "sqlite"
  url      = env("DATABASE_URL")
}
```

**Paso 2.** Apunta `DATABASE_URL` a tu base de datos:

```
DATABASE_URL="postgresql://usuario:clave@host/medscan?sslmode=require"
```

**Paso 3.** Genera y aplica la migración:

```powershell
npx prisma migrate dev --name inicial
```

El esquema no usa `enum`, precisamente para que este cambio sea trivial.

### Variables de entorno en producción

| Variable | Valor en producción |
|---|---|
| `DATABASE_URL` | Cadena de conexión PostgreSQL |
| `APP_BASE_URL` | La URL pública HTTPS real, sin barra final |
| `SESSION_SECRET` | Secreto aleatorio nuevo, **distinto** del de desarrollo |
| `EMERGENCY_RATE_LIMIT_MAX` | Ajusta según el uso esperado |
| `EMERGENCY_RATE_LIMIT_WINDOW_MINUTES` | Ajusta según el uso esperado |

### Lista de verificación antes de publicar

- [ ] `SESSION_SECRET` es nuevo, aleatorio y de al menos 32 bytes.
- [ ] `APP_BASE_URL` es la URL HTTPS pública (no `localhost`).
- [ ] `npm run db:seed` **no** se ha ejecutado en producción.
- [ ] La base de datos no contiene datos de prueba.
- [ ] El despliegue sirve por HTTPS.
- [ ] Se han impreso QRs nuevos generados con la URL definitiva.
- [ ] Se ha revisado la retención de los registros de acceso (`purgeOldAccessLogs`).

### Despliegue en Vercel

1. Sube el repositorio a GitHub.
2. Importa el proyecto en Vercel.
3. Crea una base PostgreSQL (por ejemplo Neon, con plan gratuito) y copia su
   cadena de conexión.
4. Define las variables de entorno en el panel de Vercel.
5. Cambia el `provider` a `postgresql` antes de desplegar.
6. Ejecuta las migraciones contra la base de producción:

   ```powershell
   npx prisma migrate deploy
   ```

---

## 11. Alcance: lo que este sistema no hace

Fuera del alcance de esta primera versión, por decisión explícita:

- Diagnóstico mediante inteligencia artificial.
- Prescripción o recomendación de medicamentos.
- Medición de signos vitales.
- Conexión con sensores o dispositivos médicos.
- Integración con hospitales o servicios de ambulancia.
- Expedientes clínicos completos.
- Pagos, suscripciones o comercio electrónico.
- Geolocalización automática.
- Notificaciones automáticas a contactos.

La aplicación se concentra en tres cosas: **registrar** información médica,
**generar internamente** los códigos QR descargables y **consultar** esa
información en una emergencia.

---

## Aviso

MedScan es un prototipo académico. La información que muestra ha sido declarada
por la persona titular del perfil o por quien la registró, y puede estar
incompleta o desactualizada. **No sustituye a la atención médica profesional ni
a los servicios de urgencia.** Ante una emergencia real, contacta a los
servicios de urgencia de tu localidad.

Los datos incluidos en `prisma/seed.ts` son **ficticios** y existen únicamente
para poder probar el sistema.

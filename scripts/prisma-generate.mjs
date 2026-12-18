// MedScan - Genera el cliente de Prisma para el entorno correcto
//
// El cliente que genera Prisma esta atado al motor del esquema, asi que no sirve
// el mismo para local (SQLite) y para Vercel (PostgreSQL).
//
// Este script decide cual toca segun donde se ejecute:
//
//   - En Vercel (la variable VERCEL la pone la plataforma durante el build)
//     genera la variante de PostgreSQL, que antes produce
//     scripts/schema-vercel.mjs a partir del esquema unico.
//   - En cualquier otro sitio genera la de SQLite, que es la del desarrollo
//     local y la que usan las pruebas.
//
// Se resuelve aqui, y no con configuracion del proyecto, para que `npm run build`
// haga lo correcto sin que nadie tenga que acordarse de elegir un comando.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const enVercel = Boolean(process.env.VERCEL);

let esquema = "prisma/schema.prisma";

if (enVercel) {
  // Genera primero la variante de PostgreSQL a partir del esquema unico.
  const generacion = spawnSync(process.execPath, ["scripts/schema-vercel.mjs"], {
    stdio: "inherit",
  });
  if (generacion.status !== 0) process.exit(generacion.status ?? 1);
  esquema = "prisma/schema.vercel.prisma";
}

console.log(`  Motor de base de datos: ${enVercel ? "PostgreSQL (Vercel)" : "SQLite (local)"}`);
console.log(`  Esquema: ${esquema}`);

// Se invoca el CLI por su archivo JavaScript con `process.execPath`, en lugar de
// pasar por `npx` con `shell: true`. Asi no hay una cadena de shell de por medio
// que haya que escapar, y funciona igual en Windows y en Linux.
const prismaCli = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url),
);

const prisma = spawnSync(process.execPath, [prismaCli, "generate", `--schema=${esquema}`], {
  stdio: "inherit",
});

if (prisma.status !== 0) process.exit(prisma.status ?? 1);

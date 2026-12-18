// MedScan - Genera el esquema de Prisma para Vercel
//
// En local el proyecto usa SQLite (un archivo, sin instalar nada, funciona sin
// conexion). En Vercel eso no sirve: el sistema de archivos es efimero y la base
// se borraria en cada despliegue. Produccion necesita PostgreSQL.
//
// Prisma NO permite poner el motor en una variable de entorno
// (`provider = env("DB_PROVIDER")` no valida), y el cliente que genera esta atado
// al motor. Asi que hacen falta dos variantes del mismo esquema.
//
// En lugar de mantener dos archivos a mano —que se separarian con el tiempo— se
// genera uno a partir del otro. `prisma/schema.prisma` es la unica fuente de
// verdad; este script escribe la variante de PostgreSQL.
//
// Si alguien cambia la linea del datasource, la sustitucion deja de coincidir y
// el script FALLA en vez de generar en silencio un esquema equivocado. Es
// deliberado: un fallo ruidoso aqui es mucho mas barato que un despliegue que
// arranca con el motor incorrecto.

import { readFileSync, writeFileSync } from "node:fs";

const ORIGEN = "prisma/schema.prisma";
const DESTINO = "prisma/schema.vercel.prisma";

const DEBE_DECIR = 'provider = "sqlite"';
const DIRA = 'provider = "postgresql"';

const esquema = readFileSync(ORIGEN, "utf8");

const apariciones = esquema.split(DEBE_DECIR).length - 1;

if (apariciones !== 1) {
  console.error(
    `\n  ERROR: se esperaba encontrar exactamente una vez ${DEBE_DECIR}\n` +
      `  en ${ORIGEN}, y aparece ${apariciones} vez/veces.\n\n` +
      `  Si has cambiado el bloque datasource, actualiza tambien este script:\n` +
      `  es el unico punto que traduce SQLite a PostgreSQL para el despliegue.\n`,
  );
  process.exit(1);
}

const generado =
  "// ARCHIVO GENERADO - NO EDITAR A MANO\n" +
  "// Lo produce scripts/schema-vercel.mjs a partir de prisma/schema.prisma.\n" +
  "// Cualquier cambio hecho aqui se pierde en el siguiente despliegue.\n\n" +
  esquema.replace(DEBE_DECIR, DIRA);

writeFileSync(DESTINO, generado, "utf8");
console.log(`  Generado ${DESTINO} con provider = "postgresql".`);

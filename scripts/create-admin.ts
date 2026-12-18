// MedScan - Crea la primera cuenta de administrador
//
// Por que existe este script:
//
//   `prisma/seed.ts` crea dos cuentas con contrasenas FIJAS y publicadas en el
//   repositorio. Una de ellas es ADMIN, que ve TODOS los perfiles del sistema.
//   Ejecutar el seed en produccion dejaria una cuenta de administrador viva con
//   una contrasena que cualquiera puede leer en GitHub.
//
//   Como ademas el registro publico solo crea OPERATOR (a proposito), no hay
//   ninguna otra via para tener un administrador. De ahi este script: crea esa
//   primera cuenta con una contrasena que eliges tu y que no se versiona.
//
// Uso:
//
//   ADMIN_PASSWORD="..." npm run admin:create -- correo@ejemplo.org "Nombre Apellido"
//
// La contrasena se pasa por variable de entorno, no como argumento, para que no
// quede escrita en el historial del shell ni en la lista de procesos.
//
// Si la cuenta ya existe, actualiza su contrasena y se asegura de que sea ADMIN
// y de que este activa. Sirve, por tanto, tambien para recuperar el acceso a un
// administrador cuya contrasena se perdio.

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto";
import { registerSchema } from "../src/lib/validation";

const prisma = new PrismaClient();

/// Oculta la contrasena de una cadena de conexion antes de mostrarla.
function urlSinSecretos(url: string | undefined): string {
  if (!url) return "(sin definir)";
  return url.replace(/\/\/[^@]*@/, "//***@");
}

function salir(mensaje: string): never {
  console.error(`\n  ERROR: ${mensaje}\n`);
  process.exit(1);
}

async function main(): Promise<void> {
  const [emailArg, nameArg] = process.argv.slice(2);

  if (!emailArg) {
    salir(
      "falta el correo.\n\n" +
        '  Uso: ADMIN_PASSWORD="..." npm run admin:create -- correo@ejemplo.org "Nombre Apellido"',
    );
  }

  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    salir(
      "falta la contrasena.\n\n" +
        "  Pasala en la variable ADMIN_PASSWORD para que no quede en el historial\n" +
        "  del shell:\n\n" +
        '    ADMIN_PASSWORD="..." npm run admin:create -- correo@ejemplo.org "Nombre"',
    );
  }

  // El nombre es opcional. Se distingue "no lo he indicado" de "lo he indicado":
  // en el primer caso se usa la parte anterior a la arroba SOLO al crear la
  // cuenta, y al actualizar se respeta el nombre que ya tenia. Si no, recuperar
  // una contrasena olvidada borraria el nombre real sin avisar.
  const nombreIndicado = nameArg?.trim();
  const nombrePorDefecto = emailArg.split("@")[0];

  // Se reutiliza el esquema del registro para no tener dos reglas distintas de
  // contrasena. Se pasa la misma dos veces porque ese esquema pide confirmacion:
  // aqui no hay riesgo de tecleo erroneo, porque el valor viene de una variable.
  const parsed = registerSchema.safeParse({
    name: nombreIndicado ?? nombrePorDefecto,
    email: emailArg,
    password,
    passwordConfirmation: password,
  });

  if (!parsed.success) {
    const detalles = parsed.error.issues
      .map((issue) => `    - ${issue.path.join(".") || "dato"}: ${issue.message}`)
      .join("\n");
    salir(`los datos no son validos:\n\n${detalles}`);
  }

  const { email, name } = parsed.data;
  const passwordHash = await hashPassword(password);

  console.log(`\n  Base de datos: ${urlSinSecretos(process.env.DATABASE_URL)}`);

  const existente = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      // El nombre solo se toca si se indico en esta ejecucion.
      ...(nombreIndicado ? { name } : {}),
      // Se reafirman el rol y el estado: si la cuenta existia degradada o
      // desactivada, tras esto vuelve a ser un administrador operativo.
      role: "ADMIN",
      isActive: true,
    },
    create: {
      email,
      name,
      passwordHash,
      role: "ADMIN",
    },
    select: { id: true, email: true, role: true, name: true },
  });

  console.log(
    existente
      ? `\n  Cuenta existente actualizada como administrador.`
      : `\n  Cuenta de administrador creada.`,
  );
  console.log(`    Correo: ${user.email}`);
  console.log(`    Rol:    ${user.role}`);
  console.log(`\n  La contrasena no se muestra: es la que acabas de escribir.\n`);
}

main()
  .catch(async (error) => {
    console.error("\n  ERROR:", error instanceof Error ? error.message : error, "\n");
    await prisma.$disconnect();
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

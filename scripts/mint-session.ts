// Utilidad de desarrollo: emite cookies de sesion validas para poder probar las
// rutas administrativas con curl, sin depender de un navegador.
//
// Vive fuera de `src/` a proposito: no forma parte de la aplicacion y no debe
// desplegarse. Usa el mismo codigo de firma que el servidor, asi que las
// sesiones que produce son indistinguibles de las de un inicio de sesion real.

import { PrismaClient } from "@prisma/client";
import { createSessionToken, SESSION_COOKIE_NAME } from "../src/lib/session";

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Uso: tsx scripts/mint-session.ts <email>");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, name: true },
  });

  if (!user) {
    console.error(`No existe ningun usuario con el correo ${email}`);
    process.exit(1);
  }

  const { token, expiresAt } = await createSessionToken({ userId: user.id, role: user.role });

  // Salida en formato apto para curl: nombre=valor, para usar con -b.
  console.log(`${SESSION_COOKIE_NAME}=${token}`);
  console.error(
    `Sesion emitida para ${user.name} <${email}> rol=${user.role}, expira ${expiresAt.toISOString()}`,
  );

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

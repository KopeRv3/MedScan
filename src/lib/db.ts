// MedScan - Cliente Prisma
//
// En desarrollo, Next.js recarga los modulos en cada cambio. Sin el patron
// singleton se crearia una conexion nueva a la base de datos en cada recarga y
// la base acabaria agotando el limite de conexiones.

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // En desarrollo se registran las advertencias y los errores, pero no cada
    // consulta: el registro de consultas podria volcar datos medicos a la
    // consola y a los archivos de log.
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

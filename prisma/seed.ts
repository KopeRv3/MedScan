// MedScan - Datos de prueba
//
// ATENCION: todos los datos de este archivo son FICTICIOS y existen unicamente
// para poder probar la aplicacion durante el desarrollo. No corresponden a
// ninguna persona real. El enunciado prohibe expresamente usar informacion
// medica real en las pruebas iniciales, y con razon: estos datos acabarian en
// capturas de pantalla, en la documentacion y en la base de datos de desarrollo.
//
// Ejecutar con:  npm run db:seed

import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/lib/crypto";

const prisma = new PrismaClient();

/// En el seed se generan los tokens con la misma primitiva que en produccion,
/// para no introducir una ruta de codigo distinta solo para las pruebas.
function publicToken(): string {
  return randomBytes(24).toString("base64url");
}

const DEMO_PASSWORD = "MedScan2026Demo";

async function main() {
  console.log("Sembrando datos FICTICIOS de prueba…\n");

  // -------------------------------------------------------------------------
  // Usuarios administradores
  // -------------------------------------------------------------------------
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const admin = await prisma.user.upsert({
    where: { email: "admin@medscan.test" },
    update: {},
    create: {
      email: "admin@medscan.test",
      passwordHash,
      name: "Administradora de prueba",
      role: "ADMIN",
    },
  });

  const operador = await prisma.user.upsert({
    where: { email: "operador@medscan.test" },
    update: {},
    create: {
      email: "operador@medscan.test",
      passwordHash,
      name: "Operador de prueba",
      role: "OPERATOR",
    },
  });

  console.log(`Usuarios creados:`);
  console.log(`  ADMIN    ${admin.email}`);
  console.log(`  OPERATOR ${operador.email}`);
  console.log(`  Contrasena para ambos: ${DEMO_PASSWORD}\n`);

  // -------------------------------------------------------------------------
  // Perfil 1: ficha completa, a nombre del administrador.
  // Sirve para comprobar que la vista de emergencia muestra todos los bloques.
  // -------------------------------------------------------------------------
  const existente1 = await prisma.profile.findFirst({
    where: { internalCode: "MED-DEMO1" },
    select: { id: true },
  });

  if (!existente1) {
    await prisma.profile.create({
      data: {
        publicToken: publicToken(),
        internalCode: "MED-DEMO1",
        fullName: "Ana Lucia Herrera Campos (datos ficticios)",
        // Fecha ficticia: 1985-03-14
        birthDate: new Date("1985-03-14T00:00:00Z"),
        bloodType: "O_POSITIVO",
        emergencyNotes:
          "DATO DE PRUEBA. Porta una placa metalica por fractura previa de clavicula. No se conoce ninguna otra condicion relevante.",
        isActive: true,
        ownerId: admin.id,
        chronicConditions: {
          create: [
            { name: "Diabetes mellitus tipo 2 (prueba)", notes: "Diagnosticada en 2019 (ficticio)" },
            { name: "Hipertension arterial (prueba)", notes: null },
          ],
        },
        medications: {
          create: [
            {
              name: "Metformina (prueba)",
              dose: "850 mg",
              frequency: "Cada 12 horas",
              notes: "Con alimentos",
            },
            {
              name: "Losartan (prueba)",
              dose: "50 mg",
              frequency: "Una vez al dia",
              notes: null,
            },
          ],
        },
        allergies: {
          create: [
            {
              substance: "Penicilina (prueba)",
              severity: "GRAVE",
              reaction: "Urticaria generalizada y dificultad respiratoria",
            },
            {
              substance: "Polen (prueba)",
              severity: "LEVE",
              reaction: "Estornudos y congestion nasal",
            },
          ],
        },
        emergencyContacts: {
          create: [
            {
              name: "Carlos Herrera (ficticio)",
              relationship: "Padre",
              phone: "+52 55 1234 5678",
              isPrimary: true,
            },
            {
              name: "Maria Campos (ficticio)",
              relationship: "Madre",
              phone: "+52 55 8765 4321",
              isPrimary: false,
            },
          ],
        },
      },
    });
    console.log("Perfil 1 creado: ficha completa (MED-DEMO1)");
  } else {
    console.log("Perfil 1 ya existia (MED-DEMO1)");
  }

  // -------------------------------------------------------------------------
  // Perfil 2: ficha con datos ausentes.
  // Es el caso mas importante de probar: la vista de emergencia debe mostrar
  // "No registrado" en los campos vacios y NUNCA deducir que la persona no
  // tiene alergias o enfermedades por el hecho de que no se hayan declarado.
  // -------------------------------------------------------------------------
  const existente2 = await prisma.profile.findFirst({
    where: { internalCode: "MED-DEMO2" },
    select: { id: true },
  });

  if (!existente2) {
    await prisma.profile.create({
      data: {
        publicToken: publicToken(),
        internalCode: "MED-DEMO2",
        fullName: "Bruno Salas Nunez (datos ficticios)",
        // Sin fecha de nacimiento: no declarada.
        birthDate: null,
        // Sin grupo sanguineo: el campo queda vacio a proposito.
        bloodType: null,
        emergencyNotes: null,
        isActive: true,
        ownerId: operador.id,
        // Sin enfermedades, sin medicamentos, sin alergias declaradas.
        chronicConditions: { create: [] },
        medications: { create: [] },
        allergies: { create: [] },
        emergencyContacts: {
          create: [
            {
              name: "Sin datos de contacto (ficticio)",
              relationship: "No declarada",
              phone: "+52 55 0000 0000",
              isPrimary: true,
            },
          ],
        },
      },
    });
    console.log("Perfil 2 creado: ficha con datos ausentes (MED-DEMO2)");
  } else {
    console.log("Perfil 2 ya existia (MED-DEMO2)");
  }

  // -------------------------------------------------------------------------
  // Perfil 3: perfil deshabilitado.
  // Permite comprobar que un enlace desactivado responde con el mensaje
  // adecuado y no muestra ningun dato medico.
  // -------------------------------------------------------------------------
  const existente3 = await prisma.profile.findFirst({
    where: { internalCode: "MED-DEMO3" },
    select: { id: true },
  });

  if (!existente3) {
    await prisma.profile.create({
      data: {
        publicToken: publicToken(),
        internalCode: "MED-DEMO3",
        fullName: "Perfil deshabilitado de prueba (datos ficticios)",
        birthDate: new Date("1990-07-22T00:00:00Z"),
        bloodType: "A_NEGATIVO",
        emergencyNotes: "Este perfil esta desactivado para probar el bloqueo del enlace.",
        isActive: false,
        ownerId: admin.id,
        allergies: {
          create: [{ substance: "Ibuprofeno (prueba)", severity: "MODERADA", reaction: null }],
        },
      },
    });
    console.log("Perfil 3 creado: perfil deshabilitado (MED-DEMO3)");
  } else {
    console.log("Perfil 3 ya existia (MED-DEMO3)");
  }

  // -------------------------------------------------------------------------
  // Resumen con los enlaces de emergencia para poder probar el QR.
  // -------------------------------------------------------------------------
  const perfiles = await prisma.profile.findMany({
    select: { internalCode: true, fullName: true, publicToken: true, isActive: true },
    orderBy: { internalCode: "asc" },
  });

  const baseUrl = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  console.log("\nEnlaces de emergencia generados:");
  for (const perfil of perfiles) {
    const estado = perfil.isActive ? "habilitado" : "DESHABILITADO";
    console.log(`  [${estado}] ${perfil.internalCode}  ${baseUrl}/emergencia/${perfil.publicToken}`);
  }

  console.log(
    "\nRecordatorio: estos datos son ficticios y sirven solo para probar el sistema.",
  );
}

main()
  .catch((error) => {
    console.error("Error al sembrar los datos:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

// Genera capturas de pantalla de las pantallas principales.
// Utilidad de desarrollo para documentar el proyecto; no forma parte de la
// aplicacion desplegada.

import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "scripts/capturas";
const PASSWORD = "MedScan2026Demo";
const prisma = new PrismaClient();

async function main() {
  mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch();

  // --- Escritorio: panel de administracion
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await desktop.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${OUT}/01-acceso.png` });

  await page.fill('input[name="email"]', "admin@medscan.test");
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin/, { timeout: 20000 });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/02-listado.png`, fullPage: true });

  const p1 = await prisma.profile.findFirst({
    where: { internalCode: "MED-DEMO1" },
    select: { id: true, publicToken: true },
  });

  await page.goto(`${BASE}/admin/perfiles/${p1?.id}`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${OUT}/03-panel-qr.png`, fullPage: false });

  await page.goto(`${BASE}/admin/perfiles/nuevo`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${OUT}/04-formulario.png`, fullPage: true });

  await desktop.close();

  // --- Movil: vista publica de emergencia, el escenario real de uso
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const phone = await mobile.newPage();

  await phone.goto(`${BASE}/emergencia/${p1?.publicToken}`, { waitUntil: "networkidle" });
  await phone.screenshot({ path: `${OUT}/05-emergencia-completa.png`, fullPage: true });

  const p2 = await prisma.profile.findFirst({
    where: { internalCode: "MED-DEMO2" },
    select: { publicToken: true },
  });
  await phone.goto(`${BASE}/emergencia/${p2?.publicToken}`, { waitUntil: "networkidle" });
  await phone.screenshot({ path: `${OUT}/06-emergencia-sin-datos.png`, fullPage: true });

  await phone.goto(`${BASE}/emergencia/${"x".repeat(32)}`, { waitUntil: "networkidle" });
  await phone.screenshot({ path: `${OUT}/07-enlace-no-disponible.png` });

  await mobile.close();
  await browser.close();
  await prisma.$disconnect();

  console.log(`Capturas generadas en ${OUT}/`);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

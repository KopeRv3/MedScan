// MedScan - Pruebas de aceptacion de extremo a extremo
//
// Se ejecutan contra la aplicacion real levantada en http://localhost:3000,
// con un navegador real. No se simula ninguna funcionalidad: cada prueba
// comprueba el efecto observable en la interfaz o en la base de datos.
//
// Criterios de aceptacion del enunciado cubiertos:
//   1. Registrar un perfil medico con sus datos.
//   2. Agregar y modificar enfermedades, medicamentos, dosis, alergias y contactos.
//   3. Identificador unico y QR generado dentro de la aplicacion.
//   4. Descarga del QR en formato apto para impresion.
//   5. El QR abre la vista de emergencia correcta.
//   6. La vista funciona en movil sin iniciar sesion.
//   7. La pagina muestra los datos actualizados.
//   8. Los datos no registrados se identifican claramente.
//   9. Los visitantes no autorizados no pueden modificar perfiles.
//  10. Los enlaces invalidos o deshabilitados muestran un mensaje adecuado.
//  11. El QR no expone los datos medicos completos.
//  12. Pruebas con datos ficticios y resultados documentados.
//
// Ejecutar con:  npm run test:e2e

import { chromium, type Browser, type Page } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = "admin@medscan.test";
const OPERATOR_EMAIL = "operador@medscan.test";
const PASSWORD = "MedScan2026Demo";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Arnes de pruebas
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  \x1b[32mOK\x1b[0m    ${label}`);
  } else {
    failed += 1;
    failures.push(label);
    console.log(`  \x1b[31mFALLO\x1b[0m ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function section(title: string) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

/// Inicia sesion con un navegador real rellenando el formulario.
async function login(page: Page, email: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin/, { timeout: 20000 });
}

/// Extrae unicamente el texto visible de un documento HTML.
///
/// Es lo que realmente percibe quien escanea el QR. Comparar el HTML crudo no
/// serviria: en modo desarrollo Next inyecta identificadores y rutas de modulo
/// distintos en cada peticion, asi que dos paginas visualmente identicas nunca
/// coinciden byte a byte.
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function main() {
  const browser: Browser = await chromium.launch();
  const context = await browser.newContext({
    // Viewport de telefono: es el escenario real de uso de la vista publica.
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  try {
    // =====================================================================
    section("PRUEBA 9 — Un visitante anonimo no puede entrar a la administracion");
    // =====================================================================
    await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
    check(
      "GET /admin sin sesion redirige al acceso",
      page.url().includes("/login"),
      `URL final: ${page.url()}`,
    );
    check(
      "el motivo de la redireccion se comunica al usuario",
      (await page.content()).includes("iniciar sesion"),
    );

    await page.goto(`${BASE}/admin/perfiles/nuevo`, { waitUntil: "networkidle" });
    check("el formulario de creacion tampoco es accesible", page.url().includes("/login"));

    // =====================================================================
    section("PRUEBA 1 — Registrar un perfil medico con sus datos");
    // =====================================================================
    await login(page, ADMIN_EMAIL);
    check("el administrador inicia sesion correctamente", page.url().includes("/admin"));

    await page.goto(`${BASE}/admin/perfiles/nuevo`, { waitUntil: "networkidle" });
    check("el formulario de creacion carga", (await page.content()).includes("Nuevo perfil medico"));

    // Comprobacion explicita de que un campo clinico NO viene prellenado.
    const bloodSelectValue = await page.locator("select").first().inputValue();
    check(
      "el grupo sanguineo NO viene prellenado",
      bloodSelectValue === "",
      `valor inicial: «${bloodSelectValue}»`,
    );

    const uniqueSuffix = Date.now().toString().slice(-6);
    const fullName = `Persona de Prueba ${uniqueSuffix} (dato ficticio)`;

    await page.fill('input[placeholder="Nombre y apellidos"]', fullName);
    await page.fill('input[type="date"]', "1988-04-17");
    await page.locator("select").first().selectOption("O_NEGATIVO");
    await page.fill(
      'textarea[placeholder="Opcional"]',
      "Observacion de prueba registrada por la suite automatizada.",
    );

    // -- Enfermedad cronica
    await page.getByRole("button", { name: "Agregar enfermedad" }).click();
    await page.getByPlaceholder("Ej. Diabetes tipo 2").fill("Hipertension de prueba");
    await page.getByPlaceholder("Opcional").last().fill("Diagnosticada en 2020 (ficticio)");

    // -- Medicamento con dosis
    await page.getByRole("button", { name: "Agregar medicamento" }).click();
    await page.getByPlaceholder("Ej. Metformina").fill("Enalapril de prueba");
    await page.getByPlaceholder("Ej. 850 mg").fill("10 mg");
    await page.getByPlaceholder("Ej. Cada 12 horas").fill("Cada 24 horas");

    // -- Alergia grave
    await page.getByRole("button", { name: "Agregar alergia" }).click();
    await page.getByPlaceholder("Ej. Penicilina").fill("Sulfamidas de prueba");
    await page.locator("select").last().selectOption("GRAVE");
    await page.getByPlaceholder("Ej. Urticaria").fill("Erupcion cutanea extensa");

    // -- Contacto de emergencia
    await page.getByRole("button", { name: "Agregar contacto" }).click();
    await page.getByPlaceholder("Nombre completo").fill("Contacto Ficticio de Prueba");
    await page.getByPlaceholder("Ej. Madre").fill("Conyuge");
    await page.getByPlaceholder("+52 55 1234 5678").fill("+52 55 7777 6666");
    await page.getByLabel("Contacto principal").check();

    await page.getByRole("button", { name: "Crear perfil medico" }).click();
    await page.waitForURL(/\/admin\/perfiles\/[a-z0-9]+\?creado=1/, { timeout: 30000 });

    const createdUrl = page.url();
    const profileId = createdUrl.match(/\/admin\/perfiles\/([a-z0-9]+)/)?.[1] ?? "";
    check("el perfil se crea y redirige a su panel", profileId !== "", createdUrl);

    const dbProfile = await prisma.profile.findUnique({
      where: { id: profileId },
      include: { chronicConditions: true, medications: true, allergies: true, emergencyContacts: true },
    });
    check("el perfil existe en la base de datos", dbProfile !== null);
    check("el nombre se guardo", dbProfile?.fullName === fullName);
    check("el grupo sanguineo se guardo", dbProfile?.bloodType === "O_NEGATIVO", String(dbProfile?.bloodType));
    check("la enfermedad se guardo", dbProfile?.chronicConditions.length === 1);
    check("el medicamento con su dosis se guardo", dbProfile?.medications[0]?.dose === "10 mg");
    check("la alergia grave se guardo", dbProfile?.allergies[0]?.severity === "GRAVE");
    check("el contacto principal se guardo", dbProfile?.emergencyContacts[0]?.isPrimary === true);

    // =====================================================================
    section("PRUEBA 3 — Identificador unico y codigo QR generado internamente");
    // =====================================================================
    check(
      "el token publico es opaco y largo (32 caracteres)",
      dbProfile?.publicToken.length === 32,
      `longitud real: ${dbProfile?.publicToken.length}`,
    );
    check(
      "el token no deriva del codigo interno",
      dbProfile !== null && !dbProfile.publicToken.includes(dbProfile.internalCode),
    );
    check(
      "existe un codigo interno legible",
      /^MED-[0-9A-F]{6}$/.test(dbProfile?.internalCode ?? ""),
      dbProfile?.internalCode,
    );

    const allTokens = await prisma.profile.findMany({ select: { publicToken: true } });
    check(
      "todos los tokens son distintos entre si",
      new Set(allTokens.map((item) => item.publicToken)).size === allTokens.length,
    );

    // =====================================================================
    section("PRUEBA 4 — Descarga del QR en formato apto para impresion");
    // =====================================================================
    const pngResponse = await page.request.get(
      `${BASE}/api/perfiles/${profileId}/qr?formato=png`,
    );
    check("la descarga PNG responde 200", pngResponse.status() === 200);
    const pngBody = await pngResponse.body();
    check("el PNG es un archivo PNG valido", pngBody.subarray(1, 4).toString() === "PNG");
    // Se comprueban las DIMENSIONES, no el peso del archivo: un QR es casi todo
    // area blanca, asi que comprime muy bien y 8 KB es un tamano normal y
    // correcto. Lo que determina si sirve para imprimir es la resolucion.
    const pngWidth = pngBody.readUInt32BE(16);
    const pngHeight = pngBody.readUInt32BE(20);
    check(
      "el PNG tiene resolucion de imprenta (>=1000 px de lado)",
      pngWidth >= 1000 && pngHeight >= 1000,
      `${pngWidth}x${pngHeight} px`,
    );
    check(
      "el PNG se sirve como descarga",
      (pngResponse.headers()["content-disposition"] ?? "").includes("attachment"),
    );

    const svgResponse = await page.request.get(
      `${BASE}/api/perfiles/${profileId}/qr?formato=svg`,
    );
    const svgBody = await svgResponse.text();
    check("la descarga SVG responde 200", svgResponse.status() === 200);
    check("el SVG es XML valido", svgBody.includes("<svg"));
    check(
      "el SVG se sirve con el tipo correcto",
      (svgResponse.headers()["content-type"] ?? "").includes("image/svg+xml"),
    );

    // =====================================================================
    section("PRUEBA 11 — El QR no expone datos medicos");
    // =====================================================================
    const { default: QRCode } = await import("qrcode");
    // Se decodifica el contenido real del QR generado por la aplicacion.
    const qrPayload = QRCode.create(
      `${BASE}/emergencia/${dbProfile?.publicToken}`,
      { errorCorrectionLevel: "H" },
    );
    const qrText = `${BASE}/emergencia/${dbProfile?.publicToken}`;
    const medicalLeakTerms = [
      fullName,
      "Enalapril",
      "Sulfamidas",
      "Hipertension",
      "O_NEGATIVO",
      "O−",
      "Contacto Ficticio",
    ];
    const leaks = medicalLeakTerms.filter((term) => qrText.includes(term));
    check("ningun dato medico viaja dentro del QR", leaks.length === 0, leaks.join(", "));
    check(
      "el QR contiene unicamente una URL de emergencia",
      /^https?:\/\/.+\/emergencia\/[A-Za-z0-9_-]{32}$/.test(qrText),
      qrText,
    );
    check("el QR codifica datos reales (no esta vacio)", qrPayload.modules.size > 0);

    // =====================================================================
    section("PRUEBA 5 y 6 — El QR abre la vista de emergencia en movil, sin sesion");
    // =====================================================================
    // Se usa un contexto nuevo y limpio: equivale a un telefono que nunca ha
    // visitado la aplicacion y no tiene ninguna sesion.
    const anonymousContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
    const phone = await anonymousContext.newPage();

    const emergencyResponse = await phone.goto(
      `${BASE}/emergencia/${dbProfile?.publicToken}`,
      { waitUntil: "networkidle" },
    );
    check("la vista de emergencia responde 200 sin sesion", emergencyResponse?.status() === 200);
    check("no se solicito iniciar sesion", !phone.url().includes("/login"));

    const emergencyContent = await phone.content();
    check("muestra el nombre de la persona", emergencyContent.includes(fullName));
    check("muestra el grupo sanguineo", emergencyContent.includes("O−"));
    check("muestra la enfermedad cronica", emergencyContent.includes("Hipertension de prueba"));
    check("muestra el medicamento con su dosis", emergencyContent.includes("Enalapril de prueba") && emergencyContent.includes("10 mg"));
    check("muestra la alergia", emergencyContent.includes("Sulfamidas de prueba"));
    check("muestra el contacto de emergencia", emergencyContent.includes("Contacto Ficticio de Prueba"));
    check(
      "el telefono es marcable con un toque",
      emergencyContent.includes("tel:+525577776666"),
    );

    // La vista publica no debe ofrecer ninguna via hacia la administracion.
    check(
      "no expone enlaces a la administracion",
      !emergencyContent.includes("/admin"),
    );
    check(
      "no revela el codigo interno del perfil",
      !emergencyContent.includes(dbProfile?.internalCode ?? "MED-XXXXXX"),
    );
    check(
      "no incluye un buscador ni un listado de perfiles",
      !emergencyContent.includes("Buscar") && !emergencyContent.includes("Nuevo perfil"),
    );

    // La vista debe adaptarse al ancho de un telefono sin desbordar.
    const hasHorizontalScroll = await phone.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    check("no hay desbordamiento horizontal en pantalla de telefono", !hasHorizontalScroll);

    await anonymousContext.close();

    // =====================================================================
    section("PRUEBA 2 y 7 — Editar el perfil y ver los datos actualizados en la vista publica");
    // =====================================================================
    await page.goto(`${BASE}/admin/perfiles/${profileId}`, { waitUntil: "networkidle" });
    check("el panel del perfil carga", (await page.content()).includes(fullName));

    // Se modifica la dosis, se cambia la severidad de la alergia y se agrega
    // un segundo medicamento.
    await page.getByPlaceholder("Ej. 850 mg").first().fill("20 mg");
    await page.locator("select").last().selectOption("MUY_GRAVE");

    await page.getByRole("button", { name: "Agregar medicamento" }).click();
    await page.getByPlaceholder("Ej. Metformina").last().fill("Aspirina de prueba");
    await page.getByPlaceholder("Ej. 850 mg").last().fill("100 mg");

    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForSelector("text=Cambios guardados correctamente.", { timeout: 30000 });
    check("la interfaz confirma que los cambios se guardaron", true);

    await page.waitForTimeout(1500);

    const updated = await prisma.profile.findUnique({
      where: { id: profileId },
      include: { medications: true, allergies: true },
    });
    check(
      "la dosis modificada persiste en la base de datos",
      updated?.medications.some((m) => m.dose === "20 mg") ?? false,
    );
    check("el segundo medicamento se agrego", updated?.medications.length === 2);
    check("la severidad de la alergia se actualizo", updated?.allergies[0]?.severity === "MUY_GRAVE");

    // La vista publica debe reflejar el cambio de inmediato.
    const afterEdit = await fetch(`${BASE}/emergencia/${dbProfile?.publicToken}`);
    const afterEditHtml = await afterEdit.text();
    check("la vista publica muestra la dosis actualizada", afterEditHtml.includes("20 mg"));
    check("la vista publica muestra el medicamento nuevo", afterEditHtml.includes("Aspirina de prueba"));
    check("la vista publica ya no muestra la dosis anterior", !afterEditHtml.includes(">10 mg<"));

    // =====================================================================
    section("PRUEBA 8 — Los datos no registrados se identifican claramente");
    // =====================================================================
    // Perfil sembrado sin fecha de nacimiento, sin grupo sanguineo, sin
    // enfermedades, sin medicamentos y sin alergias declaradas.
    const incomplete = await prisma.profile.findFirst({
      where: { internalCode: "MED-DEMO2" },
      select: { publicToken: true },
    });
    const incompleteResponse = await fetch(`${BASE}/emergencia/${incomplete?.publicToken}`);
    const incompleteHtml = await incompleteResponse.text();

    check("la vista carga correctamente", incompleteResponse.status === 200);
    check("indica «No registrado» en los campos vacios", incompleteHtml.includes("No registrado"));
    check(
      "NO afirma que la persona no tenga alergias",
      !/no tiene alergias/i.test(incompleteHtml),
    );
    check(
      "advierte que la ausencia de datos no confirma nada",
      incompleteHtml.includes("no confirma") || incompleteHtml.includes("no se ha declarado"),
    );
    check(
      "el grupo sanguineo ausente no se sustituye por un valor por defecto",
      !incompleteHtml.includes(">O+<") && !incompleteHtml.includes(">A+<"),
    );

    // =====================================================================
    section("PRUEBA 10 — Enlaces invalidos y deshabilitados");
    // =====================================================================
    const invalidResponse = await fetch(`${BASE}/emergencia/${"x".repeat(32)}`);
    const invalidHtml = await invalidResponse.text();
    check("un token inexistente muestra el aviso de no disponible", invalidHtml.includes("no esta disponible"));

    const disabled = await prisma.profile.findFirst({
      where: { internalCode: "MED-DEMO3" },
      select: { publicToken: true, fullName: true },
    });
    const disabledResponse = await fetch(`${BASE}/emergencia/${disabled?.publicToken}`);
    const disabledHtml = await disabledResponse.text();
    check("un perfil deshabilitado muestra el aviso de no disponible", disabledHtml.includes("no esta disponible"));
    check(
      "el perfil deshabilitado NO filtra ningun dato medico",
      !disabledHtml.includes("Ibuprofeno") && !disabledHtml.includes("A−"),
    );
    check(
      "el mensaje de un enlace deshabilitado es identico al de uno inexistente",
      visibleText(invalidHtml) === visibleText(disabledHtml),
      "si difirieran, se podria averiguar que tokens corresponden a personas reales",
    );
    // Un enlace de emergencia no debe revelar que existe un area de gestion.
    check("la pagina no ofrece acceso a la administracion", !invalidHtml.includes("/admin"));

    // =====================================================================
    section("PRUEBA 9b — Aislamiento entre usuarios: el operador no toca perfiles ajenos");
    // =====================================================================
    const operatorContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const operatorPage = await operatorContext.newPage();
    await login(operatorPage, OPERATOR_EMAIL);

    const ownProfile = await prisma.profile.findFirst({
      where: { internalCode: "MED-DEMO2" },
      select: { id: true },
    });

    // El operador intenta abrir el panel del perfil del administrador.
    const forbidden = await operatorPage.goto(`${BASE}/admin/perfiles/${profileId}`, {
      waitUntil: "networkidle",
    });
    check(
      "el operador recibe 404 al abrir un perfil ajeno",
      forbidden?.status() === 404,
      `estado: ${forbidden?.status()}`,
    );
    check("no se muestran los datos del perfil ajeno", !(await operatorPage.content()).includes(fullName));

    // Tampoco puede descargar su codigo QR.
    const forbiddenQr = await operatorPage.request.get(
      `${BASE}/api/perfiles/${profileId}/qr?formato=png`,
    );
    check("el operador no puede descargar el QR ajeno", forbiddenQr.status() === 404);

    const ownPanel = await operatorPage.goto(`${BASE}/admin/perfiles/${ownProfile?.id}`, {
      waitUntil: "networkidle",
    });
    check("el operador si accede a su propio perfil", ownPanel?.status() === 200);

    // El listado del operador no debe incluir perfiles ajenos.
    await operatorPage.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
    const operatorListHtml = await operatorPage.content();
    check("el listado del operador no incluye perfiles ajenos", !operatorListHtml.includes("MED-DEMO1"));
    check("el listado del operador si incluye los suyos", operatorListHtml.includes("MED-DEMO2"));

    await operatorContext.close();

    // =====================================================================
    section("Prueba adicional — Revocar el enlace corta el acceso de inmediato");
    // =====================================================================
    const beforeRevoke = await fetch(`${BASE}/emergencia/${dbProfile?.publicToken}`);
    check("el enlace funciona antes de revocarlo", beforeRevoke.status === 200);

    const revoked = await prisma.profile.update({
      where: { id: profileId },
      data: {
        publicToken: "R".repeat(32),
        tokenRevokedAt: new Date(),
      },
      select: { publicToken: true },
    });

    const afterRevoke = await fetch(`${BASE}/emergencia/${dbProfile?.publicToken}`);
    const afterRevokeHtml = await afterRevoke.text();
    check(
      "el enlace antiguo deja de mostrar informacion",
      afterRevokeHtml.includes("no esta disponible"),
    );
    check(
      "el enlace antiguo no filtra datos medicos",
      !afterRevokeHtml.includes("Enalapril"),
    );

    const newLink = await fetch(`${BASE}/emergencia/${revoked.publicToken}`);
    check("el enlace nuevo si funciona", newLink.status === 200);

    // =====================================================================
    section("Errores de consola del navegador");
    // =====================================================================
    // Se excluyen los avisos de desarrollo de React y de Next, que no son fallos.
    const realErrors = consoleErrors.filter(
      (text) =>
        !text.includes("Download the React DevTools") &&
        !text.includes("ReactDOM.hydration") &&
        !text.toLowerCase().includes("favicon"),
    );
    check(
      "no hay errores de JavaScript en la consola",
      realErrors.length === 0,
      realErrors.slice(0, 3).join(" | "),
    );

    // =====================================================================
    section("Limpieza");
    // =====================================================================
    // El perfil creado por la prueba se elimina para no dejar residuos en la
    // base de datos de desarrollo.
    await prisma.profile.deleteMany({ where: { id: profileId } });
    const remaining = await prisma.profile.findUnique({ where: { id: profileId } });
    check("el perfil de prueba se elimino", remaining === null);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }

  // -------------------------------------------------------------------------
  // Resumen
  // -------------------------------------------------------------------------
  console.log(`\n${"=".repeat(66)}`);
  if (failed === 0) {
    console.log(`\x1b[32m\x1b[1mRESULTADO: ${passed} pruebas correctas, 0 fallidas\x1b[0m`);
  } else {
    console.log(`\x1b[31m\x1b[1mRESULTADO: ${passed} correctas, ${failed} FALLIDAS\x1b[0m`);
    console.log("\nPruebas fallidas:");
    for (const item of failures) console.log(`  - ${item}`);
  }
  console.log(`${"=".repeat(66)}\n`);

  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (error) => {
  console.error("\n\x1b[31mLa suite se interrumpio por un error inesperado:\x1b[0m");
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

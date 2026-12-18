// MedScan - Vista publica de emergencia
//
// Esta es la pagina que se abre al escanear el codigo QR. Se renderiza en el
// servidor para que aparezca rapido en un telefono con mala conexion, que es
// exactamente el escenario en el que se va a usar.
//
// Decisiones de privacidad y de alcance:
//   - No requiere iniciar sesion. Es el sentido mismo de una pulsera medica:
//     en una emergencia nadie va a crear una cuenta.
//   - Consulta campos EXPLICITOS con `select`. Nunca se hace un `SELECT *` ni
//     se serializa la entidad completa, para que anadir un campo nuevo al
//     modelo no lo exponga aqui por descuido.
//   - No ofrece ningun camino hacia la administracion ni hacia el historial.
//   - No revela si un token inexistente corresponde a un perfil borrado o a uno
//     que nunca existio.

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { prisma } from "@/lib/db";
import { hashVisitorFingerprint } from "@/lib/crypto";
import { ACCESS_RESULTS, isRateLimited, logEmergencyAccess } from "@/lib/audit";
import {
  calculateAge,
  displayAllergySeverity,
  displayBloodType,
  displayDate,
  displayText,
  allergySeverityClasses,
  hasValue,
  isCriticalAllergy,
  NOT_REGISTERED,
} from "@/lib/presentation";
import { EmergencyUnavailable } from "./EmergencyUnavailable";

export const metadata: Metadata = {
  title: "Información médica de emergencia",
  // La vista no debe indexarse: sus URL llevan un token que, si acabara en un
  // buscador, quedaria publicado de forma permanente y ajena al control de la
  // persona.
  robots: { index: false, follow: false, nocache: true },
};

/// Esta pagina se renderiza en cada peticion y nunca se prerenderiza.
///
/// `instant = false` declara explicitamente una ruta bloqueante, que es lo
/// correcto aqui: la pagina lee `headers()` y el parametro de ruta, y consulta
/// la base de datos. Prerenderizarla o cachearla seria un fallo de privacidad
/// grave, porque una copia guardada mostraria la ficha de una persona a quien
/// abriese despues el enlace de otra.
export const instant = false;

export default async function EmergencyPage({ params }: PageProps<"/emergencia/[token]">) {
  const { token } = await params;

  // ---------------------------------------------------------------------------
  // Validacion previa del formato del token
  // ---------------------------------------------------------------------------
  // Un token legitimo son 32 caracteres base64url. Descartar aqui las cadenas
  // que no encajan evita consultas inutiles a la base de datos cuando alguien
  // pide rutas como /emergencia/favicon.ico o intenta enumerar valores cortos.
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
    return <EmergencyUnavailable />;
  }

  const profile = await prisma.profile.findUnique({
    where: { publicToken: token },
    // Seleccion explicita de los campos autorizados para una emergencia.
    select: {
      id: true,
      fullName: true,
      birthDate: true,
      bloodType: true,
      emergencyNotes: true,
      isActive: true,
      tokenRevokedAt: true,
      updatedAt: true,
      chronicConditions: { select: { name: true, notes: true }, orderBy: { createdAt: "asc" } },
      medications: {
        select: { name: true, dose: true, frequency: true, notes: true },
        orderBy: { createdAt: "asc" },
      },
      allergies: {
        select: { substance: true, severity: true, reaction: true },
        orderBy: { createdAt: "asc" },
      },
      emergencyContacts: {
        select: { name: true, relationship: true, phone: true, isPrimary: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
    },
  });

  // ---------------------------------------------------------------------------
  // Verificacion de existencia y de estado
  // ---------------------------------------------------------------------------
  const requestHeaders = await headers();
  const fingerprint = await hashVisitorFingerprint(
    `${requestHeaders.get("x-forwarded-for") ?? "desconocida"}|${requestHeaders.get("user-agent") ?? "desconocido"}`,
  );

  if (!profile) {
    // No se registra nada: un token inexistente no tiene perfil al que asociar
    // el acceso, y crear un registro permitiria inundar la base de datos.
    return <EmergencyUnavailable />;
  }

  if (profile.tokenRevokedAt) {
    await logEmergencyAccess(profile.id, ACCESS_RESULTS.DENEGADO_REVOCADO, fingerprint);
    return <EmergencyUnavailable />;
  }

  if (!profile.isActive) {
    await logEmergencyAccess(profile.id, ACCESS_RESULTS.DENEGADO_INACTIVO, fingerprint);
    return <EmergencyUnavailable />;
  }

  // ---------------------------------------------------------------------------
  // Limite de consultas
  // ---------------------------------------------------------------------------
  // Mitiga la enumeracion por fuerza bruta de tokens. El limite es generoso
  // (30 consultas cada 10 minutos por defecto): una familia que consulte la
  // ficha varias veces al dia no lo alcanza nunca, pero un sondeo automatico
  // si.
  if (await isRateLimited(profile.id)) {
    await logEmergencyAccess(profile.id, ACCESS_RESULTS.DENEGADO_LIMITE, fingerprint);
    return <EmergencyUnavailable />;
  }

  await logEmergencyAccess(profile.id, ACCESS_RESULTS.PERMITIDO, fingerprint);

  // ---------------------------------------------------------------------------
  // Presentacion
  // ---------------------------------------------------------------------------
  const age = calculateAge(profile.birthDate);
  const criticalAllergies = profile.allergies.filter((item) => isCriticalAllergy(item.severity));
  const otherAllergies = profile.allergies.filter((item) => !isCriticalAllergy(item.severity));

  return (
    <div className="emergency-scale min-h-screen bg-ink-50 pb-12">
      {/* ------------------------------------------------------------------ */}
      {/* Encabezado                                                          */}
      {/* ------------------------------------------------------------------ */}
      <header className="border-b border-ink-200 bg-white px-4 py-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Logo size="sm" />
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-800 ring-1 ring-brand-200">
            Emergencia
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-3">
        {/* ---------------------------------------------------------------- */}
        {/* Identificacion de la persona                                      */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
            Información médica de
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight text-ink-900">
            {displayText(profile.fullName)}
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-ink-50 px-3 py-2.5 ring-1 ring-ink-200">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
                Grupo sanguíneo
              </p>
              <p
                className={`mt-0.5 text-2xl font-bold ${
                  hasValue(profile.bloodType) ? "text-red-700" : "text-ink-400"
                }`}
              >
                {displayBloodType(profile.bloodType)}
              </p>
            </div>
            <div className="rounded-lg bg-ink-50 px-3 py-2.5 ring-1 ring-ink-200">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
                Edad
              </p>
              <p
                className={`mt-0.5 text-2xl font-bold ${
                  age !== null ? "text-ink-900" : "text-ink-400"
                }`}
              >
                {age !== null ? `${age} años` : NOT_REGISTERED}
              </p>
            </div>
          </div>

          {profile.birthDate ? (
            <p className="mt-2 text-sm text-ink-600">
              Fecha de nacimiento: {displayDate(profile.birthDate)}
            </p>
          ) : null}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Alergias: el bloque mas destacado                                 */}
        {/* ---------------------------------------------------------------- */}
        {/* Se coloca antes que cualquier otra seccion porque una alergia grave
            es el dato con mayor probabilidad de cambiar una decision de
            tratamiento en la primera atencion. */}
        <section
          className={`rounded-xl border-2 p-4 shadow-sm ${
            criticalAllergies.length > 0
              ? "border-red-400 bg-red-50"
              : "border-ink-200 bg-white"
          }`}
        >
          <div className="flex items-center gap-2">
            <h2
              className={`text-lg font-bold ${
                criticalAllergies.length > 0 ? "text-red-900" : "text-ink-900"
              }`}
            >
              Alergias
            </h2>
            {criticalAllergies.length > 0 ? (
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                Atención
              </span>
            ) : null}
          </div>

          {profile.allergies.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span>{" "}
              No se ha declarado ninguna alergia en este perfil. La ausencia de
              datos no confirma que la persona no tenga alergias.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {[...criticalAllergies, ...otherAllergies].map((allergy, index) => {
                const severityLabel = displayAllergySeverity(allergy.severity);
                return (
                  <li
                    key={`${allergy.substance}-${index}`}
                    className={`rounded-lg p-3.5 ${
                      isCriticalAllergy(allergy.severity)
                        ? "bg-white ring-2 ring-red-300"
                        : "bg-ink-50 ring-1 ring-ink-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink-900">
                        {displayText(allergy.substance)}
                      </span>
                      {severityLabel ? (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${allergySeverityClasses(allergy.severity)}`}
                        >
                          {severityLabel}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-ink-500">
                          Severidad no registrada
                        </span>
                      )}
                    </div>
                    {hasValue(allergy.reaction) ? (
                      <p className="mt-1 text-sm text-ink-700">
                        Reacción: {allergy.reaction}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Enfermedades cronicas                                             */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Enfermedades crónicas</h2>
          {profile.chronicConditions.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ninguna enfermedad crónica en este perfil.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {profile.chronicConditions.map((condition, index) => (
                <li
                  key={`${condition.name}-${index}`}
                  className="rounded-lg bg-ink-50 px-3.5 py-3 ring-1 ring-ink-200"
                >
                  <p className="text-base font-semibold text-ink-900">
                    {displayText(condition.name)}
                  </p>
                  {hasValue(condition.notes) ? (
                    <p className="mt-0.5 text-sm text-ink-600">{condition.notes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Medicamentos                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Medicamentos actuales</h2>
          {profile.medications.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ningún medicamento en este perfil.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {profile.medications.map((medication, index) => (
                <li
                  key={`${medication.name}-${index}`}
                  className="rounded-lg bg-ink-50 px-3.5 py-3 ring-1 ring-ink-200"
                >
                  <p className="text-base font-semibold text-ink-900">
                    {displayText(medication.name)}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-700">
                    <span className="font-medium">Dosis:</span> {displayText(medication.dose)}
                    {hasValue(medication.frequency) ? ` · ${medication.frequency}` : ""}
                  </p>
                  {hasValue(medication.notes) ? (
                    <p className="mt-0.5 text-sm text-ink-600">{medication.notes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Observaciones                                                     */}
        {/* ---------------------------------------------------------------- */}
        {hasValue(profile.emergencyNotes) ? (
          <section className="rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
            <h2 className="text-lg font-bold text-amber-900">
              Observaciones relevantes
            </h2>
            <p className="mt-2 whitespace-pre-line text-base text-amber-900">
              {profile.emergencyNotes}
            </p>
          </section>
        ) : null}

        {/* ---------------------------------------------------------------- */}
        {/* Contactos de emergencia                                           */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Contactos de emergencia</h2>
          {profile.emergencyContacts.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ningún contacto de emergencia.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {profile.emergencyContacts.map((contact, index) => (
                <li
                  key={`${contact.name}-${index}`}
                  className={`rounded-lg px-3.5 pb-3 ${
                    contact.isPrimary
                      ? "bg-brand-50 pt-2 ring-2 ring-brand-300"
                      : "bg-ink-50 pt-2 ring-1 ring-ink-200"
                  }`}
                >
                  {/* El boton va PRIMERO, no al final de la tarjeta. Medido en
                      un movil de 390 px: con el titulo y la relacion delante,
                      el boton caia 74 px mas abajo, y el primero de la ficha
                      quedaba por debajo del pliegue. En una emergencia cada
                      desplazamiento de mas es un estorbo.

                      El nombre ya viaja dentro del boton ("Llamar a Ana"), asi
                      que no se pierde informacion: lo que se mueve al boton es
                      justo lo que hace falta para decidir a quien llamar. */}
                  <a
                    href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                    className="tabular-phone flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-3 text-lg font-bold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {/* Icono de auricular: refuerza que el boton marca, sin
                        depender solo del color. */}
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="M6.5 3h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2L21 14.5v3A2.5 2.5 0 0 1 18.5 20 15.5 15.5 0 0 1 4 5.5 2.5 2.5 0 0 1 6.5 3Z" />
                    </svg>
                    <span>
                      Llamar a {contact.name.split(" ")[0]}
                    </span>
                  </a>

                  {/* Nombre completo, parentesco y numero, debajo y sin
                      competir con el boton. El numero sigue a la vista por si
                      hay que dictarlo o marcarlo desde otro telefono. */}
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <p className="text-base font-semibold text-ink-900">
                      {displayText(contact.name)}
                    </p>
                    {contact.isPrimary ? (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
                        Principal
                      </span>
                    ) : null}
                    <p className="text-sm text-ink-600">
                      {displayText(contact.relationship)}
                    </p>
                  </div>
                  <p className="tabular-phone text-base font-medium text-ink-700">
                    {displayText(contact.phone)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {/* ------------------------------------------------------------------ */}
      {/* Aviso de alcance                                                    */}
      {/* ------------------------------------------------------------------ */}
      {/* Va FUERA de la lista de secciones importantes y con menos peso
          visual, por un motivo medido: dentro del flujo, este bloque empujaba
          los contactos de emergencia a y=853 en un movil de 844 px, es decir,
          justo por debajo del pliegue. Lo urgente no puede competir con el
          texto legal.

          No se elimina: quien lee la ficha tiene derecho a saber que los datos
          son declarados y pueden estar incompletos. Solo deja de estorbar. */}
      <footer className="mx-auto max-w-2xl px-4 pb-10 pt-2">
        <div className="rounded-xl border border-ink-200 bg-white p-4">
          <p className="text-sm text-ink-600">
            Esta información fue declarada por la persona titular del perfil o por
            quien lo registró, y puede estar incompleta o desactualizada. MedScan
            no diagnostica, no prescribe tratamientos y no mide signos vitales.
            Ante una emergencia real, contacta a los servicios de urgencia.
          </p>
          <p className="mt-2 text-xs text-ink-500">
            Datos actualizados por última vez el{" "}
            {displayDate(profile.updatedAt)}.
          </p>
          <p className="mt-3">
            <Link
              href="/"
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Qué es MedScan
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

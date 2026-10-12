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
  title: "Informacion medica de emergencia",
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
      <header className="border-b border-ink-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Logo size="sm" />
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-800 ring-1 ring-brand-200">
            Emergencia
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        {/* ---------------------------------------------------------------- */}
        {/* Identificacion de la persona                                      */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
            Informacion medica de
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight text-ink-900">
            {displayText(profile.fullName)}
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-ink-50 px-3 py-2.5 ring-1 ring-ink-200">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
                Grupo sanguineo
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
                {age !== null ? `${age} anos` : NOT_REGISTERED}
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
          className={`rounded-xl border-2 p-5 shadow-sm ${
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
                Atencion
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
                        Reaccion: {allergy.reaction}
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
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Enfermedades cronicas</h2>
          {profile.chronicConditions.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ninguna enfermedad cronica en este perfil.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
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
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Medicamentos actuales</h2>
          {profile.medications.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ningun medicamento en este perfil.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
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
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">Contactos de emergencia</h2>
          {profile.emergencyContacts.length === 0 ? (
            <p className="mt-2 text-base text-ink-600">
              <span className="font-semibold text-ink-800">{NOT_REGISTERED}.</span> No se
              ha declarado ningun contacto de emergencia.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {profile.emergencyContacts.map((contact, index) => (
                <li
                  key={`${contact.name}-${index}`}
                  className={`rounded-lg px-3.5 py-3 ${
                    contact.isPrimary
                      ? "bg-brand-50 ring-2 ring-brand-300"
                      : "bg-ink-50 ring-1 ring-ink-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-ink-900">
                      {displayText(contact.name)}
                    </p>
                    {contact.isPrimary ? (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
                        Principal
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {displayText(contact.relationship)}
                  </p>
                  {/* Enlace tel: para poder llamar con un toque. Es la accion
                      mas probable de quien esta leyendo esta pantalla. */}
                  <a
                    href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                    className="tabular-phone mt-1.5 inline-flex items-center gap-1.5 text-lg font-bold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-800"
                  >
                    {displayText(contact.phone)}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Aviso de alcance                                                  */}
        {/* ---------------------------------------------------------------- */}
        <footer className="rounded-xl border border-ink-200 bg-white p-4">
          <p className="text-sm text-ink-600">
            Esta informacion fue declarada por la persona titular del perfil o por
            quien lo registro, y puede estar incompleta o desactualizada. MedScan
            no diagnostica, no prescribe tratamientos y no mide signos vitales.
            Ante una emergencia real, contacta a los servicios de urgencia.
          </p>
          <p className="mt-2 text-xs text-ink-500">
            Datos actualizados por ultima vez el{" "}
            {displayDate(profile.updatedAt)}.
          </p>
          <p className="mt-3">
            <Link
              href="/"
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Que es MedScan
            </Link>
          </p>
        </footer>
      </main>
    </div>
  );
}

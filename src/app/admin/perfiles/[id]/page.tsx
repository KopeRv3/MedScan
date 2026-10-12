import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Badge, Card, CardBody, CardHeader } from "@/components/ui";
import { requireProfileAccess, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildEmergencyUrl, generateQrDataUrl } from "@/lib/qr";
import { toDateInputValue } from "@/lib/presentation";
import { ProfileForm } from "../ProfileForm";
import { updateProfileAction } from "../actions";
import { DangerZone } from "./DangerZone";
import { QrPanel } from "./QrPanel";

export const metadata: Metadata = {
  title: "Administrar perfil",
};

/// Ruta bloqueante: depende de la sesion y muestra datos medicos que deben
/// estar siempre actualizados.
export const instant = false;

/// Panel de administracion de un perfil: edicion, codigo QR y acciones de
/// riesgo.
///
/// `requireProfileAccess` comprueba la sesion Y la propiedad del perfil. Si el
/// perfil no existe o la sesion no tiene autorizacion sobre el, se responde con
/// un 404 en ambos casos: distinguirlos permitiria a un operador averiguar que
/// identificadores de perfil existen.
export default async function ProfileDetailPage({
  params,
  searchParams,
}: PageProps<"/admin/perfiles/[id]">) {
  const { id } = await params;
  const search = await searchParams;

  const { authorized } = await requireProfileAccess(id);
  if (!authorized) notFound();

  const profile = await prisma.profile.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true, email: true } },
      chronicConditions: { orderBy: { createdAt: "asc" } },
      medications: { orderBy: { createdAt: "asc" } },
      allergies: { orderBy: { createdAt: "asc" } },
      emergencyContacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      _count: { select: { accessLogs: true } },
    },
  });

  if (!profile) notFound();

  const session = await requireSession();
  const emergencyUrl = buildEmergencyUrl(profile.publicToken);
  const qrDataUrl = await generateQrDataUrl(emergencyUrl);
  const justCreated = search.creado === "1";

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Encabezado                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <nav className="text-sm text-ink-500" aria-label="Ruta de navegacion">
          <Link href="/admin" className="hover:text-brand-700 hover:underline">
            Perfiles
          </Link>
          <span className="mx-2" aria-hidden="true">
            /
          </span>
          <span className="text-ink-700">Administrar</span>
        </nav>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900">
            {profile.fullName}
          </h1>
          {profile.isActive ? (
            <Badge tone="success">Enlace habilitado</Badge>
          ) : (
            <Badge tone="danger">Enlace deshabilitado</Badge>
          )}
        </div>

        <p className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-600">
          <span>
            Codigo interno:{" "}
            <span className="font-mono text-xs tracking-wide text-ink-800">
              {profile.internalCode}
            </span>
          </span>
          <span>
            Propietario: {profile.owner.name}
            {profile.owner.email ? ` (${profile.owner.email})` : ""}
          </span>
          <span>
            Consultas publicas registradas: {profile._count.accessLogs}
          </span>
        </p>
      </div>

      {justCreated ? (
        <Alert tone="success" title="Perfil creado correctamente">
          El codigo QR ya esta disponible. Descargalo e imprimelo para la pulsera.
        </Alert>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* Verificacion previa al despliegue de la URL publica                 */}
      {/* ------------------------------------------------------------------ */}
      {emergencyUrl.includes("localhost") ? (
        <Alert tone="info" title="El enlace apunta a localhost">
          Un telefono no podra abrir este enlace mientras <code>APP_BASE_URL</code>{" "}
          sea <code>localhost</code>. Para probar el QR desde un celular en la
          misma red WiFi, cambia esa variable en <code>.env</code> por la IP de
          tu computadora (por ejemplo <code>http://192.168.1.50:3000</code>) y
          reinicia el servidor.
        </Alert>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* Codigo QR                                                           */}
      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardHeader
          title="Codigo QR"
          description="Generado dentro de la aplicacion. Contiene unicamente el enlace de emergencia."
        />
        <CardBody>
          <QrPanel
            profileId={profile.id}
            internalCode={profile.internalCode}
            emergencyUrl={emergencyUrl}
            qrDataUrl={qrDataUrl}
            isActive={profile.isActive}
          />
        </CardBody>
      </Card>

      {/* ------------------------------------------------------------------ */}
      {/* Formulario de edicion                                               */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-ink-900">
          Informacion medica
        </h2>
        <ProfileForm
          mode="editar"
          action={updateProfileAction}
          profileId={profile.id}
          initialValues={{
            fullName: profile.fullName,
            birthDate: toDateInputValue(profile.birthDate),
            bloodType: profile.bloodType ?? "",
            emergencyNotes: profile.emergencyNotes ?? "",
            isActive: profile.isActive,
            chronicConditions: profile.chronicConditions.map((item) => ({
              name: item.name,
              notes: item.notes,
            })),
            medications: profile.medications.map((item) => ({
              name: item.name,
              dose: item.dose,
              frequency: item.frequency,
              notes: item.notes,
            })),
            allergies: profile.allergies.map((item) => ({
              substance: item.substance,
              severity: item.severity,
              reaction: item.reaction,
            })),
            emergencyContacts: profile.emergencyContacts.map((item) => ({
              name: item.name,
              relationship: item.relationship,
              phone: item.phone,
              isPrimary: item.isPrimary,
            })),
          }}
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Zona de riesgo                                                      */}
      {/* ------------------------------------------------------------------ */}
      <Card className="border-red-200">
        <CardHeader
          title="Estado del enlace y acciones permanentes"
          description="Cambios que afectan al funcionamiento de la pulsera ya impresa."
        />
        <CardBody>
          <DangerZone
            profileId={profile.id}
            internalCode={profile.internalCode}
            isActive={profile.isActive}
            tokenRevokedAt={
              profile.tokenRevokedAt ? profile.tokenRevokedAt.toISOString().slice(0, 10) : null
            }
          />
        </CardBody>
      </Card>

      <p className="text-xs text-ink-500">
        Administrado por {session.role === "ADMIN" ? "un administrador" : "el operador propietario"}.
        Ultima actualizacion: {profile.updatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC.
      </p>
    </div>
  );
}

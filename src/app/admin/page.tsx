import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Badge, Card, CardBody, EmptyState } from "@/components/ui";
import { profileScopeFilter, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { displayText } from "@/lib/presentation";

export const metadata: Metadata = {
  title: "Perfiles",
};

/// Ruta bloqueante por naturaleza: depende de la sesion y del parametro de
/// busqueda, y debe mostrar siempre datos frescos. Prerenderizarla expondria
/// datos medicos en una pagina estatica.
export const instant = false;

/// Listado de perfiles medicos con busqueda.
///
/// El alcance del listado depende del rol: un OPERATOR solo ve los perfiles que
/// ha creado. El filtro se aplica en la consulta a la base de datos, no en la
/// interfaz, para que un operador no pueda recibir por red datos que no le
/// corresponden.
export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const session = await requireSession();
  const params = await searchParams;

  const query = typeof params.q === "string" ? params.q.trim() : "";
  const justDeleted = params.eliminado === "1";

  const profiles = await prisma.profile.findMany({
    where: {
      ...profileScopeFilter(session),
      // Busca por nombre o por codigo interno. `contains` en SQLite no
      // distingue mayusculas de minusculas en ASCII, que es suficiente para
      // nombres y codigos.
      ...(query
        ? {
            OR: [
              { fullName: { contains: query } },
              { internalCode: { contains: query } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      internalCode: true,
      fullName: true,
      bloodType: true,
      isActive: true,
      tokenRevokedAt: true,
      updatedAt: true,
      owner: { select: { name: true } },
      _count: {
        select: {
          chronicConditions: true,
          medications: true,
          allergies: true,
          emergencyContacts: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900">
            Perfiles médicos
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            {session.role === "ADMIN"
              ? "Como administrador, ves los perfiles de todos los usuarios."
              : "Ves únicamente los perfiles que has creado."}
          </p>
        </div>
        <Link
          href="/admin/perfiles/nuevo"
          className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          Nuevo perfil
        </Link>
      </div>

      {justDeleted ? (
        <Alert tone="success">El perfil se eliminó correctamente.</Alert>
      ) : null}

      {/* Busqueda. Es un formulario GET: el termino queda en la URL, lo que
          permite recargar o compartir el resultado sin perderlo. */}
      <form method="get" className="flex flex-wrap gap-3" role="search">
        <div className="min-w-0 flex-1">
          <label htmlFor="q" className="sr-only">
            Buscar perfiles
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Buscar por nombre o código interno (ej. MED-4F2A9C)"
            className="block w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900 shadow-sm placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
        >
          Buscar
        </button>
        {query ? (
          <Link
            href="/admin"
            className="rounded-lg px-4 py-2 text-sm font-medium text-ink-600 transition hover:text-ink-900"
          >
            Limpiar
          </Link>
        ) : null}
      </form>

      {profiles.length === 0 ? (
        <Card>
          <CardBody className="py-10">
            <EmptyState
              title={query ? "Ningún perfil coincide con la búsqueda" : "Todavía no hay perfiles"}
              description={
                query
                  ? `No se encontró ningún perfil para «${query}». Prueba con otro nombre o con el código interno.`
                  : "Crea el primer perfil médico para generar su código QR."
              }
              action={
                query ? (
                  <Link
                    href="/admin"
                    className="text-sm font-medium text-brand-700 hover:underline"
                  >
                    Ver todos los perfiles
                  </Link>
                ) : (
                  <Link
                    href="/admin/perfiles/nuevo"
                    className="text-sm font-medium text-brand-700 hover:underline"
                  >
                    Crear un perfil
                  </Link>
                )
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {profiles.map((profile) => {
            const totalRegistros =
              profile._count.chronicConditions +
              profile._count.medications +
              profile._count.allergies +
              profile._count.emergencyContacts;

            return (
              <Card key={profile.id}>
                <CardBody>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/perfiles/${profile.id}`}
                          className="text-base font-semibold text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {displayText(profile.fullName)}
                        </Link>
                        {profile.isActive ? (
                          <Badge tone="success">Enlace habilitado</Badge>
                        ) : (
                          <Badge tone="danger">Enlace deshabilitado</Badge>
                        )}
                      </div>

                      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-600">
                        <div className="flex gap-1.5">
                          <dt className="font-medium text-ink-500">Código:</dt>
                          <dd className="font-mono text-xs tracking-wide text-ink-800">
                            {profile.internalCode}
                          </dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="font-medium text-ink-500">Propietario:</dt>
                          <dd>{profile.owner.name}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="font-medium text-ink-500">Registros:</dt>
                          <dd>
                            {totalRegistros === 0
                              ? "ninguno declarado"
                              : `${profile._count.chronicConditions} enf. · ${profile._count.medications} med. · ${profile._count.allergies} alerg. · ${profile._count.emergencyContacts} contactos`}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <Link
                      href={`/admin/perfiles/${profile.id}`}
                      className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
                    >
                      Administrar
                    </Link>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

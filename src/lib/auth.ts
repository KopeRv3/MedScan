// MedScan - Autorizacion en el servidor
//
// Toda decision de acceso se toma aqui, en el servidor. Ocultar un boton en la
// interfaz es una comodidad de uso, no un control de seguridad: cualquiera
// puede invocar una Server Action directamente. Por eso cada operacion que
// modifica datos vuelve a comprobar la sesion y la propiedad del perfil.

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentSession, type SessionPayload } from "@/lib/session";

export const ROLES = {
  /// Administra todos los perfiles del sistema.
  ADMIN: "ADMIN",
  /// Administra unicamente los perfiles que ha creado.
  OPERATOR: "OPERATOR",
} as const;

/// Exige una sesion valida. Si no la hay, redirige al formulario de acceso.
/// Se usa al inicio de cada pagina administrativa.
export async function requireSession(): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) redirect("/login?motivo=sesion-requerida");

  // La sesion esta firmada, pero el usuario puede haber sido desactivado o
  // eliminado despues de emitirla. Se comprueba contra la base de datos para
  // que desactivar una cuenta tenga efecto inmediato.
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, isActive: true, role: true },
  });

  if (!user || !user.isActive) redirect("/login?motivo=cuenta-inactiva");

  // El rol se toma de la base de datos, no del token: si a un usuario se le
  // concede el rol ADMIN despues de emitir la sesion, el cambio surte efecto
  // sin necesidad de volver a iniciar sesion.
  return { ...session, role: user.role };
}

/// Comprueba si la sesion puede administrar un perfil concreto.
/// Un ADMIN puede con todo; un OPERATOR solo con los perfiles que creo.
export function canManageProfile(
  session: SessionPayload,
  profileOwnerId: string,
): boolean {
  if (session.role === ROLES.ADMIN) return true;
  return session.userId === profileOwnerId;
}

/// Carga un perfil y verifica que la sesion pueda administrarlo.
/// Devuelve `null` tanto si el perfil no existe como si no esta autorizado,
/// de modo que quien no tiene permiso tampoco puede deducir si el perfil
/// existe a partir del mensaje de error.
export async function requireProfileAccess(profileId: string) {
  const session = await requireSession();

  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, ownerId: true, internalCode: true, publicToken: true },
  });

  if (!profile) return { session, profile: null, authorized: false } as const;
  if (!canManageProfile(session, profile.ownerId)) {
    return { session, profile: null, authorized: false } as const;
  }

  return { session, profile, authorized: true } as const;
}

/// Filtro de visibilidad aplicado a los listados: un OPERATOR solo ve lo suyo.
export function profileScopeFilter(session: SessionPayload) {
  return session.role === ROLES.ADMIN ? {} : { ownerId: session.userId };
}

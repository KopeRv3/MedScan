// MedScan - Server Actions de administracion de perfiles
//
// Toda mutacion de datos medicos pasa por aqui. Cada accion vuelve a comprobar
// la sesion y la propiedad del perfil: la interfaz puede ocultar un boton, pero
// una Server Action es invocable directamente, asi que la comprobacion en el
// servidor es la unica que cuenta.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { canManageProfile, requireProfileAccess, requireSession } from "@/lib/auth";
import { generateInternalCode, generatePublicToken } from "@/lib/crypto";
import { fieldErrors, profileFormSchema } from "@/lib/validation";

export type ProfileActionState = {
  message?: string;
  errors?: Record<string, string>;
};

/// Lee el JSON que envia el formulario.
/// Se envia un unico campo JSON en lugar de campos indexados porque las listas
/// (medicamentos, alergias, contactos) son de tamano variable y anidarlas en
/// FormData obligaria a inventar una convencion de nombres fragil.
function readPayload(formData: FormData): unknown {
  const raw = formData.get("payload");
  if (typeof raw !== "string" || raw.trim() === "") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/// Genera un codigo interno que no exista ya.
/// El espacio es de 16,7 millones de combinaciones, asi que la colision es muy
/// improbable; se comprueba de todos modos para no depender de la suerte y para
/// poder reintentar en lugar de devolver un error crudo de base de datos.
async function generateUniqueInternalCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateInternalCode();
    const existing = await prisma.profile.findUnique({
      where: { internalCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error("No se pudo generar un codigo interno unico tras varios intentos.");
}

/// Convierte la fecha "YYYY-MM-DD" del formulario en un Date en UTC.
/// Se fija UTC a proposito: interpretarla en la zona horaria local desplazaria
/// la fecha un dia para usuarios en husos negativos.
function parseBirthDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}

/// Crea un perfil medico con todas sus relaciones.
export async function createProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const session = await requireSession();

  const payload = readPayload(formData);
  if (payload === null) {
    return { message: "No se recibieron datos del formulario. Recarga la página e inténtalo de nuevo." };
  }

  const parsed = profileFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      message: "Revisa los campos marcados: hay información incompleta o con formato incorrecto.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  // El propietario es siempre quien crea el perfil, tomado de la sesion y no
  // del formulario: un campo enviado por el cliente podria falsificarse para
  // asignar el perfil a otro usuario.
  let newProfileId: string;
  try {
    const profile = await prisma.profile.create({
      data: {
        publicToken: generatePublicToken(),
        internalCode: await generateUniqueInternalCode(),
        fullName: data.fullName,
        birthDate: parseBirthDate(data.birthDate),
        bloodType: data.bloodType,
        emergencyNotes: data.emergencyNotes,
        isActive: data.isActive,
        ownerId: session.userId,
        chronicConditions: { create: data.chronicConditions },
        medications: { create: data.medications },
        allergies: { create: data.allergies },
        emergencyContacts: { create: data.emergencyContacts },
      },
      select: { id: true },
    });
    newProfileId = profile.id;
  } catch (error) {
    console.error("[MedScan] Error al crear el perfil:", error);
    return { message: "No se pudo guardar el perfil. Inténtalo de nuevo en unos momentos." };
  }

  revalidatePath("/admin");
  redirect(`/admin/perfiles/${newProfileId}?creado=1`);
}

/// Actualiza un perfil existente y reemplaza por completo sus listas.
///
/// Las listas se reemplazan (borrar y volver a crear) en lugar de intentar
/// diferenciarlas. Es una decision deliberada: el formulario representa el
/// estado completo de la ficha, y un reemplazo dentro de una transaccion es
/// mucho mas facil de razonar y de auditar que un algoritmo de diferencias.
export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const profileId = formData.get("profileId");
  if (typeof profileId !== "string" || profileId === "") {
    return { message: "Falta el identificador del perfil." };
  }

  // Verifica sesion y propiedad. Si no esta autorizado, `authorized` es false.
  const { session, authorized } = await requireProfileAccess(profileId);
  if (!authorized) {
    return { message: "No tienes autorización para modificar este perfil." };
  }

  const payload = readPayload(formData);
  if (payload === null) {
    return { message: "No se recibieron datos del formulario. Recarga la página e inténtalo de nuevo." };
  }

  const parsed = profileFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      message: "Revisa los campos marcados: hay información incompleta o con formato incorrecto.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      // Se usa updateMany con el filtro de propietario para que la condicion de
      // autorizacion viaje dentro de la propia escritura. Asi, aunque el rol
      // cambiara entre la comprobacion anterior y esta linea, la operacion no
      // afectaria a un perfil ajeno.
      const where =
        session.role === "ADMIN"
          ? { id: profileId }
          : { id: profileId, ownerId: session.userId };

      const updated = await tx.profile.updateMany({
        where,
        data: {
          fullName: data.fullName,
          birthDate: parseBirthDate(data.birthDate),
          bloodType: data.bloodType,
          emergencyNotes: data.emergencyNotes,
          isActive: data.isActive,
        },
      });

      if (updated.count === 0) {
        throw new Error("SIN_AUTORIZACION");
      }

      // Reemplazo de las listas relacionadas.
      await tx.chronicCondition.deleteMany({ where: { profileId } });
      await tx.medication.deleteMany({ where: { profileId } });
      await tx.allergy.deleteMany({ where: { profileId } });
      await tx.emergencyContact.deleteMany({ where: { profileId } });

      if (data.chronicConditions.length > 0) {
        await tx.chronicCondition.createMany({
          data: data.chronicConditions.map((item) => ({ ...item, profileId })),
        });
      }
      if (data.medications.length > 0) {
        await tx.medication.createMany({
          data: data.medications.map((item) => ({ ...item, profileId })),
        });
      }
      if (data.allergies.length > 0) {
        await tx.allergy.createMany({
          data: data.allergies.map((item) => ({ ...item, profileId })),
        });
      }
      if (data.emergencyContacts.length > 0) {
        await tx.emergencyContact.createMany({
          data: data.emergencyContacts.map((item) => ({ ...item, profileId })),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SIN_AUTORIZACION") {
      return { message: "No tienes autorización para modificar este perfil." };
    }
    console.error("[MedScan] Error al actualizar el perfil:", error);
    return { message: "No se pudieron guardar los cambios. Inténtalo de nuevo en unos momentos." };
  }

  // Se revalida tambien la vista de emergencia: si alguien la tiene abierta en
  // el telefono, debe ver los datos actualizados y no una copia anterior.
  revalidatePath("/admin");
  revalidatePath(`/admin/perfiles/${profileId}`);
  revalidatePath(`/emergencia`, "layout");

  return { message: "Cambios guardados correctamente." };
}

/// Habilita o deshabilita la consulta publica de un perfil sin borrar datos.
/// Es la forma de "pausar" una pulsera: el QR sigue existiendo pero la pagina
/// responde que el enlace no esta disponible.
export async function toggleProfileActiveAction(formData: FormData): Promise<void> {
  const profileId = formData.get("profileId");
  const nextState = formData.get("nextState");
  if (typeof profileId !== "string" || typeof nextState !== "string") return;

  const { authorized } = await requireProfileAccess(profileId);
  if (!authorized) return;

  await prisma.profile.update({
    where: { id: profileId },
    data: { isActive: nextState === "true" },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/perfiles/${profileId}`);
  revalidatePath(`/emergencia`, "layout");
}

/// Revoca el enlace actual y emite uno nuevo.
///
/// Es la respuesta a una pulsera perdida o a un enlace filtrado: el QR impreso
/// deja de funcionar de inmediato y el perfil sigue siendo consultable con el
/// nuevo codigo. Se conserva la fecha de revocacion como rastro historico.
export async function regenerateTokenAction(formData: FormData): Promise<void> {
  const profileId = formData.get("profileId");
  if (typeof profileId !== "string" || profileId === "") return;

  const { authorized } = await requireProfileAccess(profileId);
  if (!authorized) return;

  await prisma.profile.update({
    where: { id: profileId },
    data: {
      publicToken: generatePublicToken(),
      tokenRevokedAt: new Date(),
      // El perfil se reactiva: revocar y regenerar tiene sentido para volver a
      // poner en circulacion una pulsera nueva, no para dejarla inservible.
      isActive: true,
    },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/perfiles/${profileId}`);
  revalidatePath(`/emergencia`, "layout");
}

/// Elimina un perfil y, en cascada, todas sus relaciones y registros de acceso.
export async function deleteProfileAction(formData: FormData): Promise<void> {
  const profileId = formData.get("profileId");
  if (typeof profileId !== "string" || profileId === "") return;

  const { authorized } = await requireProfileAccess(profileId);
  if (!authorized) return;

  // El borrado se filtra tambien por propietario por la misma razon que en la
  // actualizacion: la condicion de autorizacion viaja con la escritura.
  const session = await requireSession();
  const where =
    session.role === "ADMIN" ? { id: profileId } : { id: profileId, ownerId: session.userId };

  await prisma.profile.deleteMany({ where });

  revalidatePath("/admin");
  redirect("/admin?eliminado=1");
}

/// Comprobacion reutilizable de autorizacion para acciones que reciben el
/// identificador del perfil de otra forma.
export async function canManage(profileId: string): Promise<boolean> {
  const session = await requireSession();
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { ownerId: true },
  });
  if (!profile) return false;
  return canManageProfile(session, profile.ownerId);
}

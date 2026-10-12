// MedScan - Auditoria de accesos a la vista de emergencia
//
// La vista publica no requiere autenticacion, que es precisamente el sentido de
// una pulsera medica: en una emergencia nadie va a iniciar sesion. Ese diseno
// tiene un riesgo evidente: quien obtenga el enlace ve los datos.
//
// Este modulo aporta dos mitigaciones:
//   1. Un registro de accesos que permite detectar que un enlace se ha filtrado.
//   2. Un limite de consultas por enlace, que encarece la enumeracion por
//      fuerza bruta de tokens.
//
// El registro se apoya en la propia base de datos, no en memoria del proceso.
// Un contador en memoria no sobrevive a un despliegue sin servidor, donde cada
// instancia tendria su propia copia y el limite seria evadible.

import { prisma } from "@/lib/db";

export const ACCESS_RESULTS = {
  PERMITIDO: "PERMITIDO",
  DENEGADO_INACTIVO: "DENEGADO_INACTIVO",
  DENEGADO_REVOCADO: "DENEGADO_REVOCADO",
  DENEGADO_LIMITE: "DENEGADO_LIMITE",
} as const;

export type AccessResult = (typeof ACCESS_RESULTS)[keyof typeof ACCESS_RESULTS];

function rateLimitMax(): number {
  const parsed = Number(process.env.EMERGENCY_RATE_LIMIT_MAX);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

function rateLimitWindowMs(): number {
  const parsed = Number(process.env.EMERGENCY_RATE_LIMIT_WINDOW_MINUTES);
  const minutes = Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  return minutes * 60 * 1000;
}

/// Cuenta cuantas veces se ha abierto este enlace dentro de la ventana actual.
/// Solo se cuentan los accesos permitidos: si se contaran tambien los
/// denegados, un atacante podria agotar el limite de una victima legitima.
async function countRecentAccesses(profileId: string): Promise<number> {
  return prisma.emergencyAccessLog.count({
    where: {
      profileId,
      result: ACCESS_RESULTS.PERMITIDO,
      createdAt: { gte: new Date(Date.now() - rateLimitWindowMs()) },
    },
  });
}

/// Determina si el enlace ha superado su limite de consultas en la ventana.
export async function isRateLimited(profileId: string): Promise<boolean> {
  const recent = await countRecentAccesses(profileId);
  return recent >= rateLimitMax();
}

/// Registra un acceso a la vista de emergencia.
///
/// `requesterHash` es un hash de la IP y del user-agent, nunca los valores en
/// claro: el visitante no ha dado su consentimiento y no se le puede notificar,
/// asi que se conserva lo minimo para poder contar accesos repetidos.
///
/// Este registro nunca debe hacer fallar la atencion de una emergencia: si la
/// escritura falla, el acceso se concede igualmente y solo se anota en el
/// registro del servidor.
export async function logEmergencyAccess(
  profileId: string,
  result: AccessResult,
  requesterHash: string | null,
): Promise<void> {
  try {
    await prisma.emergencyAccessLog.create({
      data: { profileId, result, requesterHash },
    });
  } catch (error) {
    console.error("[MedScan] No se pudo registrar el acceso a emergencia:", error);
  }
}

/// Elimina registros de acceso anteriores al periodo de retencion.
/// Se puede invocar desde una tarea programada. Mantener estos registros
/// indefinidamente no aporta valor y acumula datos de visitantes.
export async function purgeOldAccessLogs(retentionDays = 90): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const { count } = await prisma.emergencyAccessLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });
  return count;
}

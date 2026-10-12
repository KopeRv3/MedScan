// MedScan - Sesiones de administrador
//
// La sesion es un token firmado con HMAC-SHA256 y almacenado en una cookie
// httpOnly. Al usar exclusivamente Web Crypto (disponible en Node.js y en el
// runtime del middleware) el mismo codigo verifica la sesion en ambos sitios.
//
// El token NO contiene datos medicos ni la contrasena: solo el identificador
// del usuario, su rol y la fecha de expiracion.

import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "medscan_session";

/// Duracion de la sesion. Ocho horas cubre una jornada de trabajo.
const SESSION_TTL_SECONDS = 8 * 60 * 60;

export type SessionPayload = {
  userId: string;
  role: string;
  exp: number;
};

const encoder = new TextEncoder();

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    // En produccion un secreto ausente o debil permitiria falsificar sesiones.
    // Preferimos fallar ruidosamente antes que servir una sesion insegura.
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "SESSION_SECRET no esta definido o es demasiado corto. Definelo antes de desplegar.",
      );
    }
    return "medscan-dev-only-insecure-secret-do-not-use-in-production";
  }
  return secret;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const withPadding = padded + "=".repeat((4 - (padded.length % 4)) % 4);
    const binary = atob(withPadding);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function importKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/// Crea un token de sesion firmado.
export async function createSessionToken(
  payload: Omit<SessionPayload, "exp">,
): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(expiresAt.getTime() / 1000),
  };

  const body = base64UrlEncode(encoder.encode(JSON.stringify(fullPayload)));
  const key = await importKey();
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));

  return { token: `${body}.${base64UrlEncode(new Uint8Array(signature))}`, expiresAt };
}

/// Verifica la firma y la expiracion. Devuelve `null` ante cualquier anomalia.
export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;

  const separatorIndex = token.lastIndexOf(".");
  if (separatorIndex <= 0) return null;

  const body = token.slice(0, separatorIndex);
  const providedSignature = token.slice(separatorIndex + 1);
  const signatureBytes = base64UrlDecode(providedSignature);
  if (!signatureBytes) return null;

  try {
    const key = await importKey();
    // crypto.subtle.verify compara en tiempo constante.
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as unknown as ArrayBuffer,
      encoder.encode(body),
    );
    if (!valid) return null;

    const payloadBytes = base64UrlDecode(body);
    if (!payloadBytes) return null;

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;

    const { userId, role, exp } = parsed as Record<string, unknown>;
    if (typeof userId !== "string" || typeof role !== "string" || typeof exp !== "number") {
      return null;
    }
    if (exp * 1000 <= Date.now()) return null;

    return { userId, role, exp };
  } catch {
    return null;
  }
}

/// Lee y valida la sesion desde las cookies de la peticion actual.
export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/// Opciones de la cookie de sesion.
/// `httpOnly` impide que JavaScript la lea, lo que bloquea el robo por XSS.
/// `sameSite: "lax"` frena la mayoria de los ataques CSRF.
/// `secure` se activa solo en produccion, porque en local se sirve por HTTP.
export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

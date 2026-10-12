// MedScan - Primitivas criptograficas
//
// Se usa exclusivamente `node:crypto`, incluido en Node.js. Esto evita
// dependencias nativas (bcrypt) que fallan al compilar en Windows y mantiene
// el arbol de dependencias minimo.
//
// - Contrasenas: scrypt (derivacion lenta, resistente a fuerza bruta).
// - Tokens publicos: bytes aleatorios criptograficamente seguros.

import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

/// Envoltorio de scrypt en forma de promesa.
/// No se usa `promisify` porque su tipado selecciona la sobrecarga de tres
/// argumentos y pierde la variante que acepta las opciones de coste, que son
/// justamente las que fijan la resistencia a fuerza bruta.
function scrypt(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

// Parametros de scrypt. N=16384 es el minimo recomendado actualmente y tarda
// unas decenas de milisegundos por verificacion en hardware comun.
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const MAX_MEM = 128 * 1024 * 1024;

/// Deriva una contrasena y devuelve una cadena autocontenida con el formato:
///   scrypt$N$r$p$<salt base64url>$<hash base64url>
/// Guardar los parametros junto al hash permite endurecerlos en el futuro sin
/// invalidar las contrasenas ya almacenadas.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  // Normalizacion Unicode: evita que dos representaciones equivalentes del
  // mismo caracter produzcan hashes distintos.
  const derived = await scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAX_MEM,
  });

  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");
}

/// Verifica una contrasena contra un hash almacenado en tiempo constante.
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

    const salt = Buffer.from(parts[4], "base64url");
    const expected = Buffer.from(parts[5], "base64url");
    if (salt.length === 0 || expected.length === 0) return false;

    const derived = await scrypt(password.normalize("NFKC"), salt, expected.length, {
      N,
      r,
      p,
      maxmem: MAX_MEM,
    });

    // timingSafeEqual exige longitudes identicas; al derivar con
    // expected.length ya estan garantizadas.
    return timingSafeEqual(derived, expected);
  } catch {
    // Un hash corrupto o con parametros invalidos nunca debe autenticar.
    return false;
  }
}

/// Genera el identificador opaco que viaja dentro del codigo QR.
/// 24 bytes = 192 bits de entropia, codificados como 32 caracteres URL-safe.
/// No es secuencial ni derivable del identificador interno.
export function generatePublicToken(): string {
  return randomBytes(24).toString("base64url");
}

/// Genera el codigo legible para el operador, por ejemplo "MED-4F2A9C".
/// Sirve para localizar un perfil en la interfaz administrativa. Nunca se
/// incluye en el codigo QR ni concede acceso a nada.
export function generateInternalCode(): string {
  const hex = randomBytes(3).toString("hex").toUpperCase();
  return `MED-${hex}`;
}

/// Hash de un dato del visitante (IP + user-agent) para el registro de accesos.
/// Se usa SHA-256 con sal del secreto de sesion: permite contar accesos
/// repetidos sin conservar la IP en claro de alguien que no dio su
/// consentimiento y a quien no se puede notificar.
export async function hashVisitorFingerprint(input: string): Promise<string> {
  const secret = process.env.SESSION_SECRET ?? "medscan-dev-fallback-secret";
  const data = new TextEncoder().encode(`${secret}:${input}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Buffer.from(digest).toString("base64url");
}

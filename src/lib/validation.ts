// MedScan - Esquemas de validacion
//
// Un unico conjunto de esquemas se usa en el cliente (feedback inmediato) y en
// el servidor (autoridad final). La validacion del navegador es comodidad; la
// del servidor es la que realmente protege el sistema.
//
// REGLA MEDICA CENTRAL: ningun campo clinico tiene valor por defecto ni se
// completa automaticamente. Un dato ausente se muestra como "No registrado".
// Inventar un grupo sanguineo o un medicamento podria causar un dano real.

import { z } from "zod";

/// Grupo sanguineo. La lista es cerrada a proposito: un valor libre como "O+ "
/// o "cero positivo" impediria comparaciones fiables en una emergencia.
/// `null` significa "no registrado" y es una respuesta valida.
export const BLOOD_TYPES = [
  "A_POSITIVO",
  "A_NEGATIVO",
  "B_POSITIVO",
  "B_NEGATIVO",
  "AB_POSITIVO",
  "AB_NEGATIVO",
  "O_POSITIVO",
  "O_NEGATIVO",
] as const;

export const BLOOD_TYPE_LABELS: Record<(typeof BLOOD_TYPES)[number], string> = {
  A_POSITIVO: "A+",
  A_NEGATIVO: "A−",
  B_POSITIVO: "B+",
  B_NEGATIVO: "B−",
  AB_POSITIVO: "AB+",
  AB_NEGATIVO: "AB−",
  O_POSITIVO: "O+",
  O_NEGATIVO: "O−",
};

export const ALLERGY_SEVERITIES = ["LEVE", "MODERADA", "GRAVE", "MUY_GRAVE"] as const;

export const ALLERGY_SEVERITY_LABELS: Record<(typeof ALLERGY_SEVERITIES)[number], string> = {
  LEVE: "Leve",
  MODERADA: "Moderada",
  GRAVE: "Grave",
  MUY_GRAVE: "Muy grave",
};

/// Cadena de texto obligatoria, recortada y con longitud acotada.
function requiredText(label: string, max = 120) {
  return z
    .string({ error: `${label} es obligatorio.` })
    .trim()
    .min(1, `${label} es obligatorio.`)
    .max(max, `${label} no puede superar ${max} caracteres.`);
}

/// Cadena opcional. La cadena vacia se normaliza a `null` para que "campo
/// vacio" y "campo no informado" sean el mismo estado en la base de datos, en
/// lugar de dos representaciones distintas del mismo hecho.
function optionalText(max = 500) {
  return z
    .string()
    .trim()
    .max(max, `No puede superar ${max} caracteres.`)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);
}

// ---------------------------------------------------------------------------
// Subentidades del perfil
// ---------------------------------------------------------------------------

export const chronicConditionSchema = z.object({
  name: requiredText("El nombre de la enfermedad"),
  notes: optionalText(300),
});

export const medicationSchema = z.object({
  name: requiredText("El nombre del medicamento"),
  // La dosis es obligatoria: un medicamento sin dosis es informacion
  // incompleta y potencialmente peligrosa durante una emergencia.
  dose: requiredText("La dosis", 80),
  frequency: optionalText(80),
  notes: optionalText(300),
});

export const allergySchema = z.object({
  substance: requiredText("La sustancia"),
  severity: z
    .union([z.enum(ALLERGY_SEVERITIES), z.literal("")])
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  reaction: optionalText(300),
});

/// Telefono. Se admite un rango amplio de formatos internacionales, pero se
/// exige un minimo de digitos para descartar entradas evidentemente invalidas.
/// No se impone un formato nacional concreto porque el sistema no esta atado a
/// un pais.
export const phoneSchema = z
  .string({ error: "El telefono es obligatorio." })
  .trim()
  .min(1, "El telefono es obligatorio.")
  .max(30, "El telefono no puede superar 30 caracteres.")
  .refine(
    (value) => (value.match(/\d/g) ?? []).length >= 7,
    "El telefono debe contener al menos 7 digitos.",
  )
  .refine(
    (value) => /^[+]?[\d\s().-]+$/.test(value),
    "El telefono solo puede contener numeros, espacios, parentesis, guiones y el prefijo +.",
  );

export const emergencyContactSchema = z.object({
  name: requiredText("El nombre del contacto"),
  relationship: requiredText("La relacion con la persona", 60),
  phone: phoneSchema,
  isPrimary: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Fecha de nacimiento
// ---------------------------------------------------------------------------

/// Se recibe como "YYYY-MM-DD" desde el input date del navegador y se valida
/// como fecha real (rechaza 2025-02-30). Es opcional: no todas las personas
/// conocen o quieren declarar su fecha de nacimiento.
export const birthDateSchema = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD.")])
  .optional()
  .transform((value) => (value === "" || value === undefined ? null : value))
  .refine((value) => {
    if (value === null) return true;
    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    // Rechaza fechas que el constructor "corrige" en silencio, como el 30 de
    // febrero, que JavaScript convertiria al 2 de marzo.
    return parsed.toISOString().slice(0, 10) === value;
  }, "La fecha de nacimiento no es una fecha valida.")
  .refine((value) => {
    if (value === null) return true;
    return new Date(`${value}T00:00:00Z`) <= new Date();
  }, "La fecha de nacimiento no puede estar en el futuro.")
  .refine((value) => {
    if (value === null) return true;
    const ageLimit = new Date();
    ageLimit.setFullYear(ageLimit.getFullYear() - 130);
    return new Date(`${value}T00:00:00Z`) >= ageLimit;
  }, "Revisa la fecha de nacimiento: la edad resultante no es plausible.");

// ---------------------------------------------------------------------------
// Perfil completo
// ---------------------------------------------------------------------------

/// Esquema del formulario de creacion y edicion de un perfil.
/// Los datos de identificacion y la informacion medica son opcionales salvo el
/// nombre: una pulsera medica sin nombre es inutil en una emergencia, porque
/// nadie puede confirmar a quien pertenece la informacion mostrada.
export const profileFormSchema = z.object({
  fullName: requiredText("El nombre completo", 150),
  birthDate: birthDateSchema,
  bloodType: z
    .union([z.enum(BLOOD_TYPES), z.literal("")])
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  emergencyNotes: optionalText(1000),
  isActive: z.boolean().default(true),
  chronicConditions: z.array(chronicConditionSchema).max(50).default([]),
  medications: z.array(medicationSchema).max(50).default([]),
  allergies: z.array(allergySchema).max(50).default([]),
  emergencyContacts: z.array(emergencyContactSchema).max(20).default([]),
});

export type ProfileFormInput = z.input<typeof profileFormSchema>;
export type ProfileFormData = z.output<typeof profileFormSchema>;

// ---------------------------------------------------------------------------
// Autenticacion
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: z
    .string({ error: "El correo es obligatorio." })
    .trim()
    .toLowerCase()
    .min(1, "El correo es obligatorio.")
    .max(200, "El correo es demasiado largo.")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "El correo no tiene un formato valido."),
  password: z
    .string({ error: "La contrasena es obligatoria." })
    .min(1, "La contrasena es obligatoria.")
    .max(200, "La contrasena es demasiado larga."),
});

/// Politica de contrasenas para cuentas nuevas. Se aplica al crear usuarios,
/// no al iniciar sesion: una contrasena ya existente debe poder usarse aunque
/// no cumpla la politica actual.
export const passwordPolicy = z
  .string()
  .min(10, "La contrasena debe tener al menos 10 caracteres.")
  .max(200, "La contrasena es demasiado larga.")
  .refine((value) => /[a-zA-Z]/.test(value), "La contrasena debe incluir al menos una letra.")
  .refine((value) => /\d/.test(value), "La contrasena debe incluir al menos un numero.");

/// Convierte los errores de Zod en un mapa campo -> primer mensaje, apto para
/// mostrarlos junto a cada campo del formulario.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (!(path in result)) result[path] = issue.message;
  }
  return result;
}

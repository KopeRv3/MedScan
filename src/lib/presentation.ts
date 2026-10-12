// MedScan - Presentacion de datos medicos
//
// Aqui se concentra la regla mas importante de la interfaz: un dato ausente se
// muestra como "No registrado" y NUNCA se sustituye por un valor por defecto.
//
// Mostrar "Sin alergias" cuando el campo esta vacio seria una afirmacion
// clinica falsa: el campo vacio significa "no se ha declarado", no "no existe".
// La diferencia puede ser mortal durante una emergencia.

import {
  ALLERGY_SEVERITY_LABELS,
  BLOOD_TYPE_LABELS,
  type BLOOD_TYPES,
  type ALLERGY_SEVERITIES,
} from "@/lib/validation";

export const NOT_REGISTERED = "No registrado";

/// Texto de un campo opcional. Un valor vacio o compuesto solo de espacios se
/// trata como ausente.
export function displayText(value: string | null | undefined): string {
  if (value === null || value === undefined) return NOT_REGISTERED;
  const trimmed = value.trim();
  return trimmed === "" ? NOT_REGISTERED : trimmed;
}

/// Indica si un campo opcional tiene contenido real. Se usa para decidir si se
/// resalta una seccion como critica (solo si hay algo que resaltar).
export function hasValue(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value.trim() !== "";
}

export function displayBloodType(value: string | null | undefined): string {
  if (!value) return NOT_REGISTERED;
  return BLOOD_TYPE_LABELS[value as (typeof BLOOD_TYPES)[number]] ?? NOT_REGISTERED;
}

export function displayAllergySeverity(value: string | null | undefined): string | null {
  if (!value) return null;
  return ALLERGY_SEVERITY_LABELS[value as (typeof ALLERGY_SEVERITIES)[number]] ?? null;
}

/// Formatea una fecha como "12 de octubre de 2026" en espanol.
/// Se fija la zona horaria en UTC porque la fecha de nacimiento se almacena
/// como fecha sin hora: sin fijarla, un usuario en un huso negativo veria el
/// dia anterior.
export function displayDate(value: Date | null | undefined): string {
  if (!value) return NOT_REGISTERED;
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

/// Edad en anos cumplidos a partir de la fecha de nacimiento.
export function calculateAge(birthDate: Date | null | undefined): number | null {
  if (!birthDate) return null;
  const today = new Date();
  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

/// Convierte una fecha almacenada al formato "YYYY-MM-DD" que espera el input
/// de tipo date del navegador.
export function toDateInputValue(value: Date | null | undefined): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

/// Las alergias graves se destacan visualmente, porque son el dato con mayor
/// probabilidad de cambiar una decision de tratamiento en la primera atencion.
export function isCriticalAllergy(severity: string | null | undefined): boolean {
  return severity === "GRAVE" || severity === "MUY_GRAVE";
}

/// Estilos del distintivo de severidad. Los colores siguen la convencion
/// medica: rojo para riesgo vital, ambar para precaucion, gris para leve.
export function allergySeverityClasses(severity: string | null | undefined): string {
  switch (severity) {
    case "MUY_GRAVE":
      return "bg-red-600 text-white";
    case "GRAVE":
      return "bg-red-100 text-red-900 ring-1 ring-red-300";
    case "MODERADA":
      return "bg-amber-100 text-amber-900 ring-1 ring-amber-300";
    case "LEVE":
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-300";
    default:
      return "bg-slate-100 text-slate-600 ring-1 ring-slate-200";
  }
}

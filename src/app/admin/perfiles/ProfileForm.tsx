"use client";

// MedScan - Formulario de perfil medico
//
// Se usa tanto para crear como para editar. Las listas de enfermedades,
// medicamentos, alergias y contactos son dinamicas: se pueden agregar y quitar
// filas tantas veces como haga falta.
//
// Decision de diseno: los campos opcionales sin informar NO se prellenan con
// ningun valor. Un formulario que propusiera "O+" por defecto estaria
// afirmando un grupo sanguineo que nadie ha confirmado.

import { useActionState, useId, useState } from "react";
import {
  ALLERGY_SEVERITIES,
  ALLERGY_SEVERITY_LABELS,
  BLOOD_TYPES,
  BLOOD_TYPE_LABELS,
} from "@/lib/validation";
import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Field,
  inputClasses,
  inputErrorClasses,
} from "@/components/ui";
import type { ProfileActionState } from "@/app/admin/perfiles/actions";

// ---------------------------------------------------------------------------
// Tipos de las filas
// ---------------------------------------------------------------------------

type ConditionRow = { key: string; name: string; notes: string };
type MedicationRow = { key: string; name: string; dose: string; frequency: string; notes: string };
type AllergyRow = { key: string; substance: string; severity: string; reaction: string };
type ContactRow = { key: string; name: string; relationship: string; phone: string; isPrimary: boolean };

export type ProfileFormValues = {
  fullName: string;
  birthDate: string;
  bloodType: string;
  emergencyNotes: string;
  isActive: boolean;
  chronicConditions: { name: string; notes: string | null }[];
  medications: { name: string; dose: string; frequency: string | null; notes: string | null }[];
  allergies: { substance: string; severity: string | null; reaction: string | null }[];
  emergencyContacts: { name: string; relationship: string; phone: string; isPrimary: boolean }[];
};

/// Genera una clave para una fila AÑADIDA EN EL NAVEGADOR.
///
/// Solo se usa para filas creadas por una pulsacion del usuario, que por
/// definicion ocurren despues de la hidratacion. Para las filas que provienen
/// del servidor se usa `initialKey`, porque una clave aleatoria generada en el
/// renderizado del servidor no coincidiria con la generada en el cliente y
/// provocaria un error de hidratacion.
function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `row-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

/// Clave determinista para una fila recibida del servidor.
/// Al depender solo de la posicion, el HTML del servidor y el del cliente
/// coinciden exactamente y la hidratacion no encuentra discrepancias.
function initialKey(prefix: string, index: number): string {
  return `${prefix}-${index}`;
}

const emptyCondition = (): ConditionRow => ({ key: newKey(), name: "", notes: "" });
const emptyMedication = (): MedicationRow => ({
  key: newKey(),
  name: "",
  dose: "",
  frequency: "",
  notes: "",
});
const emptyAllergy = (): AllergyRow => ({
  key: newKey(),
  substance: "",
  severity: "",
  reaction: "",
});
const emptyContact = (): ContactRow => ({
  key: newKey(),
  name: "",
  relationship: "",
  phone: "",
  isPrimary: false,
});

// ---------------------------------------------------------------------------
// Botones auxiliares
// ---------------------------------------------------------------------------

function AddRowButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800 transition hover:bg-brand-100"
    >
      <span aria-hidden="true" className="text-base leading-none">
        +
      </span>
      {children}
    </button>
  );
}

function RemoveRowButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-800"
    >
      Quitar
    </button>
  );
}

/// Encabezado de una fila numerada dentro de una lista.
function RowHeader({ index, title }: { index: number; title: string }) {
  return (
    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
      {title} {index + 1}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

export function ProfileForm({
  mode,
  action,
  initialValues,
  profileId,
}: {
  mode: "crear" | "editar";
  action: (
    state: ProfileActionState,
    formData: FormData,
  ) => Promise<ProfileActionState>;
  initialValues?: ProfileFormValues;
  profileId?: string;
}) {
  const [state, formAction, isPending] = useActionState(action, {});

  const [fullName, setFullName] = useState(initialValues?.fullName ?? "");
  const [birthDate, setBirthDate] = useState(initialValues?.birthDate ?? "");
  const [bloodType, setBloodType] = useState(initialValues?.bloodType ?? "");
  const [emergencyNotes, setEmergencyNotes] = useState(initialValues?.emergencyNotes ?? "");
  const [isActive, setIsActive] = useState(initialValues?.isActive ?? true);

  const [conditions, setConditions] = useState<ConditionRow[]>(() =>
    initialValues?.chronicConditions.length
      ? initialValues.chronicConditions.map((item, index) => ({
          key: initialKey("cond", index),
          name: item.name,
          notes: item.notes ?? "",
        }))
      : [],
  );
  const [medications, setMedications] = useState<MedicationRow[]>(() =>
    initialValues?.medications.length
      ? initialValues.medications.map((item, index) => ({
          key: initialKey("med", index),
          name: item.name,
          dose: item.dose,
          frequency: item.frequency ?? "",
          notes: item.notes ?? "",
        }))
      : [],
  );
  const [allergies, setAllergies] = useState<AllergyRow[]>(() =>
    initialValues?.allergies.length
      ? initialValues.allergies.map((item, index) => ({
          key: initialKey("alg", index),
          substance: item.substance,
          severity: item.severity ?? "",
          reaction: item.reaction ?? "",
        }))
      : [],
  );
  const [contacts, setContacts] = useState<ContactRow[]>(() =>
    initialValues?.emergencyContacts.length
      ? initialValues.emergencyContacts.map((item, index) => ({
          key: initialKey("con", index),
          name: item.name,
          relationship: item.relationship,
          phone: item.phone,
          isPrimary: item.isPrimary,
        }))
      : [],
  );

  const fieldId = useId();
  const id = (name: string) => `${fieldId}-${name}`;
  const errors = state.errors ?? {};

  /// Construye el objeto que se envia al servidor.
  /// Las filas completamente vacias se descartan: un formulario donde alguien
  /// pulso "agregar" y no escribio nada no debe producir un registro vacio.
  ///
  /// Los valores de los selectores se envian como texto sin tipar. Los
  /// `<select>` solo ofrecen las opciones validas, pero la autoridad real es el
  /// esquema de Zod que se aplica en el servidor: si alguien manipulara el
  /// formulario para enviar un grupo sanguineo inexistente, la validacion del
  /// servidor lo rechazaria igualmente.
  function buildPayload() {
    const payload = {
      fullName,
      birthDate,
      bloodType,
      emergencyNotes,
      isActive,
      chronicConditions: conditions
        .filter((row) => row.name.trim() !== "")
        .map((row) => ({ name: row.name, notes: row.notes })),
      medications: medications
        .filter((row) => row.name.trim() !== "" || row.dose.trim() !== "")
        .map((row) => ({
          name: row.name,
          dose: row.dose,
          frequency: row.frequency,
          notes: row.notes,
        })),
      allergies: allergies
        .filter((row) => row.substance.trim() !== "")
        .map((row) => ({
          substance: row.substance,
          severity: row.severity,
          reaction: row.reaction,
        })),
      emergencyContacts: contacts
        .filter((row) => row.name.trim() !== "" || row.phone.trim() !== "")
        .map((row) => ({
          name: row.name,
          relationship: row.relationship,
          phone: row.phone,
          isPrimary: row.isPrimary,
        })),
    };
    return payload;
  }

  /// Marca un contacto como principal y desmarca el resto.
  /// Solo puede haber uno: en una emergencia hay que saber a quien llamar
  /// primero sin tener que decidirlo en el momento.
  function setPrimaryContact(key: string) {
    setContacts((rows) =>
      rows.map((row) => ({ ...row, isPrimary: row.key === key ? !row.isPrimary : false })),
    );
  }

  const inputClass = (field: string) =>
    `${inputClasses} ${errors[field] ? inputErrorClasses : ""}`;

  return (
    <form
      action={(formData) => {
        formData.set("payload", JSON.stringify(buildPayload()));
        if (profileId) formData.set("profileId", profileId);
        return formAction(formData);
      }}
      className="space-y-6"
      noValidate
    >
      {state.message ? (
        <Alert
          tone={
            state.errors || state.message.includes("No se pudo") || state.message.includes("No tienes")
              ? "error"
              : "success"
          }
        >
          {state.message}
        </Alert>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* Datos de identificación                                          */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader
          title="Datos de identificación"
          description="El nombre es obligatorio: sin él, nadie puede confirmar a quién pertenece la información mostrada."
        />
        <CardBody className="space-y-5">
          <Field
            label="Nombre completo"
            htmlFor={id("fullName")}
            required
            error={errors.fullName}
          >
            <input
              id={id("fullName")}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              maxLength={150}
              autoComplete="name"
              aria-invalid={errors.fullName ? true : undefined}
              className={inputClass("fullName")}
              placeholder="Nombre y apellidos"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Fecha de nacimiento"
              htmlFor={id("birthDate")}
              hint="Permite calcular la edad en la vista de emergencia."
              error={errors.birthDate}
            >
              <input
                id={id("birthDate")}
                type="date"
                value={birthDate}
                onChange={(event) => setBirthDate(event.target.value)}
                aria-invalid={errors.birthDate ? true : undefined}
                className={inputClass("birthDate")}
              />
            </Field>

            <Field
              label="Grupo sanguíneo"
              htmlFor={id("bloodType")}
              hint="Déjalo sin seleccionar si no está confirmado. No se asume ningún valor."
              error={errors.bloodType}
            >
              <select
                id={id("bloodType")}
                value={bloodType}
                onChange={(event) => setBloodType(event.target.value)}
                aria-invalid={errors.bloodType ? true : undefined}
                className={inputClass("bloodType")}
              >
                <option value="">No registrado</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {BLOOD_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field
            label="Observaciones médicas relevantes"
            htmlFor={id("emergencyNotes")}
            hint="Información que conviene conocer en una urgencia: implantes, cirugías previas, condiciones especiales."
            error={errors.emergencyNotes}
          >
            <textarea
              id={id("emergencyNotes")}
              value={emergencyNotes}
              onChange={(event) => setEmergencyNotes(event.target.value)}
              rows={4}
              maxLength={1000}
              className={inputClass("emergencyNotes")}
              placeholder="Opcional"
            />
          </Field>
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Enfermedades crónicas                                            */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader
          title="Enfermedades crónicas"
          description="Condiciones diagnosticadas de largo plazo."
          action={
            <AddRowButton onClick={() => setConditions((rows) => [...rows, emptyCondition()])}>
              Agregar enfermedad
            </AddRowButton>
          }
        />
        <CardBody className="space-y-4">
          {conditions.length === 0 ? (
            <EmptyState
              title="Sin enfermedades registradas"
              description="Si no agregas ninguna, la vista de emergencia mostrará «No registrado». No se asume que la persona no tenga ninguna."
            />
          ) : (
            conditions.map((row, index) => (
              <div key={row.key} className="rounded-lg border border-ink-200 bg-ink-50 p-4">
                <RowHeader index={index} title="Enfermedad" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Nombre"
                    htmlFor={id(`cond-name-${row.key}`)}
                    required
                    error={errors[`chronicConditions.${index}.name`]}
                  >
                    <input
                      id={id(`cond-name-${row.key}`)}
                      value={row.name}
                      onChange={(event) =>
                        setConditions((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, name: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={120}
                      className={inputClasses}
                      placeholder="Ej. Diabetes tipo 2"
                    />
                  </Field>
                  <Field
                    label="Notas"
                    htmlFor={id(`cond-notes-${row.key}`)}
                    error={errors[`chronicConditions.${index}.notes`]}
                  >
                    <input
                      id={id(`cond-notes-${row.key}`)}
                      value={row.notes}
                      onChange={(event) =>
                        setConditions((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, notes: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={300}
                      className={inputClasses}
                      placeholder="Opcional"
                    />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <RemoveRowButton
                    label={`Quitar la enfermedad ${index + 1}`}
                    onClick={() =>
                      setConditions((rows) => rows.filter((item) => item.key !== row.key))
                    }
                  />
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Medicamentos                                                     */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader
          title="Medicamentos actuales"
          description="La dosis es obligatoria: un medicamento sin dosis es información incompleta y potencialmente peligrosa."
          action={
            <AddRowButton onClick={() => setMedications((rows) => [...rows, emptyMedication()])}>
              Agregar medicamento
            </AddRowButton>
          }
        />
        <CardBody className="space-y-4">
          {medications.length === 0 ? (
            <EmptyState
              title="Sin medicamentos registrados"
              description="Si no agregas ninguno, la vista de emergencia mostrará «No registrado»."
            />
          ) : (
            medications.map((row, index) => (
              <div key={row.key} className="rounded-lg border border-ink-200 bg-ink-50 p-4">
                <RowHeader index={index} title="Medicamento" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Nombre"
                    htmlFor={id(`med-name-${row.key}`)}
                    required
                    error={errors[`medications.${index}.name`]}
                  >
                    <input
                      id={id(`med-name-${row.key}`)}
                      value={row.name}
                      onChange={(event) =>
                        setMedications((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, name: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={120}
                      className={inputClasses}
                      placeholder="Ej. Metformina"
                    />
                  </Field>
                  <Field
                    label="Dosis"
                    htmlFor={id(`med-dose-${row.key}`)}
                    required
                    error={errors[`medications.${index}.dose`]}
                  >
                    <input
                      id={id(`med-dose-${row.key}`)}
                      value={row.dose}
                      onChange={(event) =>
                        setMedications((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, dose: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={80}
                      className={inputClasses}
                      placeholder="Ej. 850 mg"
                    />
                  </Field>
                  <Field
                    label="Frecuencia"
                    htmlFor={id(`med-freq-${row.key}`)}
                    error={errors[`medications.${index}.frequency`]}
                  >
                    <input
                      id={id(`med-freq-${row.key}`)}
                      value={row.frequency}
                      onChange={(event) =>
                        setMedications((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, frequency: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={80}
                      className={inputClasses}
                      placeholder="Ej. Cada 12 horas"
                    />
                  </Field>
                  <Field
                    label="Notas"
                    htmlFor={id(`med-notes-${row.key}`)}
                    error={errors[`medications.${index}.notes`]}
                  >
                    <input
                      id={id(`med-notes-${row.key}`)}
                      value={row.notes}
                      onChange={(event) =>
                        setMedications((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, notes: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={300}
                      className={inputClasses}
                      placeholder="Opcional"
                    />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <RemoveRowButton
                    label={`Quitar el medicamento ${index + 1}`}
                    onClick={() =>
                      setMedications((rows) => rows.filter((item) => item.key !== row.key))
                    }
                  />
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Alergias                                                         */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader
          title="Alergias"
          description="Se muestran destacadas en la vista de emergencia. Indica la severidad cuando la conozcas."
          action={
            <AddRowButton onClick={() => setAllergies((rows) => [...rows, emptyAllergy()])}>
              Agregar alergia
            </AddRowButton>
          }
        />
        <CardBody className="space-y-4">
          {allergies.length === 0 ? (
            <EmptyState
              title="Sin alergias registradas"
              description="Importante: dejar esta lista vacía NO significa que la persona no tenga alergias, solo que no se han declarado."
            />
          ) : (
            allergies.map((row, index) => (
              <div key={row.key} className="rounded-lg border border-ink-200 bg-ink-50 p-4">
                <RowHeader index={index} title="Alergia" />
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field
                    label="Sustancia"
                    htmlFor={id(`alg-sub-${row.key}`)}
                    required
                    error={errors[`allergies.${index}.substance`]}
                  >
                    <input
                      id={id(`alg-sub-${row.key}`)}
                      value={row.substance}
                      onChange={(event) =>
                        setAllergies((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, substance: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={120}
                      className={inputClasses}
                      placeholder="Ej. Penicilina"
                    />
                  </Field>
                  <Field
                    label="Severidad"
                    htmlFor={id(`alg-sev-${row.key}`)}
                    error={errors[`allergies.${index}.severity`]}
                  >
                    <select
                      id={id(`alg-sev-${row.key}`)}
                      value={row.severity}
                      onChange={(event) =>
                        setAllergies((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, severity: event.target.value } : item,
                          ),
                        )
                      }
                      className={inputClasses}
                    >
                      <option value="">No registrada</option>
                      {ALLERGY_SEVERITIES.map((severity) => (
                        <option key={severity} value={severity}>
                          {ALLERGY_SEVERITY_LABELS[severity]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Reacción"
                    htmlFor={id(`alg-rea-${row.key}`)}
                    error={errors[`allergies.${index}.reaction`]}
                  >
                    <input
                      id={id(`alg-rea-${row.key}`)}
                      value={row.reaction}
                      onChange={(event) =>
                        setAllergies((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, reaction: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={300}
                      className={inputClasses}
                      placeholder="Ej. Urticaria"
                    />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <RemoveRowButton
                    label={`Quitar la alergia ${index + 1}`}
                    onClick={() => setAllergies((rows) => rows.filter((item) => item.key !== row.key))}
                  />
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Contactos de emergencia                                          */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader
          title="Contactos de emergencia"
          description="A quién llamar. Marca uno como principal para que aparezca primero."
          action={
            <AddRowButton onClick={() => setContacts((rows) => [...rows, emptyContact()])}>
              Agregar contacto
            </AddRowButton>
          }
        />
        <CardBody className="space-y-4">
          {contacts.length === 0 ? (
            <EmptyState
              title="Sin contactos registrados"
              description="La vista de emergencia indicará que no hay ningún contacto declarado."
            />
          ) : (
            contacts.map((row, index) => (
              <div key={row.key} className="rounded-lg border border-ink-200 bg-ink-50 p-4">
                <RowHeader index={index} title="Contacto" />
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field
                    label="Nombre"
                    htmlFor={id(`con-name-${row.key}`)}
                    required
                    error={errors[`emergencyContacts.${index}.name`]}
                  >
                    <input
                      id={id(`con-name-${row.key}`)}
                      value={row.name}
                      onChange={(event) =>
                        setContacts((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, name: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={120}
                      className={inputClasses}
                      placeholder="Nombre completo"
                    />
                  </Field>
                  <Field
                    label="Relación"
                    htmlFor={id(`con-rel-${row.key}`)}
                    required
                    error={errors[`emergencyContacts.${index}.relationship`]}
                  >
                    <input
                      id={id(`con-rel-${row.key}`)}
                      value={row.relationship}
                      onChange={(event) =>
                        setContacts((rows) =>
                          rows.map((item) =>
                            item.key === row.key
                              ? { ...item, relationship: event.target.value }
                              : item,
                          ),
                        )
                      }
                      maxLength={60}
                      className={inputClasses}
                      placeholder="Ej. Madre"
                    />
                  </Field>
                  <Field
                    label="Teléfono"
                    htmlFor={id(`con-tel-${row.key}`)}
                    required
                    hint="Incluye el prefijo del país si aplica."
                    error={errors[`emergencyContacts.${index}.phone`]}
                  >
                    <input
                      id={id(`con-tel-${row.key}`)}
                      type="tel"
                      value={row.phone}
                      onChange={(event) =>
                        setContacts((rows) =>
                          rows.map((item) =>
                            item.key === row.key ? { ...item, phone: event.target.value } : item,
                          ),
                        )
                      }
                      maxLength={30}
                      className={inputClasses}
                      placeholder="+52 55 1234 5678"
                    />
                  </Field>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-700">
                    <input
                      type="checkbox"
                      checked={row.isPrimary}
                      onChange={() => setPrimaryContact(row.key)}
                      className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-200"
                    />
                    Contacto principal
                  </label>
                  <RemoveRowButton
                    label={`Quitar el contacto ${index + 1}`}
                    onClick={() => setContacts((rows) => rows.filter((item) => item.key !== row.key))}
                  />
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Estado del enlace                                                */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader title="Estado del enlace de emergencia" />
        <CardBody>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-200"
            />
            <span>
              <span className="block text-sm font-medium text-ink-900">
                Permitir la consulta publica de este perfil
              </span>
              <span className="mt-0.5 block text-sm text-ink-600">
                Si se desactiva, el código QR dejará de mostrar información. Los
                datos se conservan y puedes volver a activarlo cuando quieras.
              </span>
            </span>
          </label>
        </CardBody>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Envio                                                            */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-300"
        >
          {isPending
            ? "Guardando…"
            : mode === "crear"
              ? "Crear perfil médico"
              : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}

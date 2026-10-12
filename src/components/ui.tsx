// MedScan - Componentes de interfaz reutilizables
//
// Un conjunto pequeno y deliberadamente limitado de piezas. El objetivo es que
// todas las pantallas compartan el mismo lenguaje visual sin que existan tres
// implementaciones distintas del mismo boton.

import type { ReactNode } from "react";

// ---------------------------------------------------------------------------
// Tarjeta
// ---------------------------------------------------------------------------

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-ink-200 bg-white shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-200 px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-ink-900">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-ink-600">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardBody({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`px-5 py-4 ${className}`}>{children}</div>;
}

// ---------------------------------------------------------------------------
// Distintivos
// ---------------------------------------------------------------------------

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-ink-100 text-ink-700 ring-1 ring-ink-200",
  success: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  warning: "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
  danger: "bg-red-50 text-red-800 ring-1 ring-red-200",
  info: "bg-brand-50 text-brand-800 ring-1 ring-brand-200",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

type AlertTone = "success" | "error" | "warning" | "info";

const ALERT_TONES: Record<AlertTone, { wrapper: string; title: string }> = {
  success: {
    wrapper: "border-emerald-300 bg-emerald-50 text-emerald-900",
    title: "text-emerald-900",
  },
  error: {
    wrapper: "border-red-300 bg-red-50 text-red-900",
    title: "text-red-900",
  },
  warning: {
    wrapper: "border-amber-300 bg-amber-50 text-amber-900",
    title: "text-amber-900",
  },
  info: {
    wrapper: "border-brand-200 bg-brand-50 text-brand-900",
    title: "text-brand-900",
  },
};

/// Mensaje de exito, error, advertencia o informacion.
/// Lleva `role="alert"` para que un lector de pantalla anuncie el mensaje en
/// cuanto aparece, sin que la persona tenga que ir a buscarlo.
export function Alert({
  tone,
  title,
  children,
}: {
  tone: AlertTone;
  title?: string;
  children?: ReactNode;
}) {
  const styles = ALERT_TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${styles.wrapper}`}
    >
      {title ? <p className={`font-semibold ${styles.title}`}>{title}</p> : null}
      {children ? <div className={title ? "mt-1" : ""}>{children}</div> : null}
    </div>
  );
}

/// Aviso de campo con error, asociado a un input concreto.
export function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-red-700">
      {message}
    </p>
  );
}

/// Estado vacio: se usa cuando una lista no tiene elementos.
/// Distingue explicitamente "no hay nada registrado" de "no se pudo cargar",
/// porque confundirlos en una ficha medica seria grave.
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-ink-300 bg-ink-50 px-4 py-6 text-center">
      <p className="text-sm font-medium text-ink-700">{title}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{description}</p>
      ) : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Envoltorios de campo de formulario
// ---------------------------------------------------------------------------

export function Field({
  label,
  htmlFor,
  hint,
  required,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink-800">
        {label}
        {required ? (
          <span className="ml-1 text-red-600" aria-hidden="true">
            *
          </span>
        ) : null}
        {!required ? (
          <span className="ml-2 text-xs font-normal text-ink-500">(opcional)</span>
        ) : null}
      </label>
      {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
      <div className="mt-1.5">{children}</div>
      <FieldError message={error} id={`${htmlFor}-error`} />
    </div>
  );
}

/// Clases compartidas por todos los controles de formulario.
/// Se centralizan para que un cambio de estilo no haya que aplicarlo en veinte
/// sitios distintos.
export const inputClasses =
  "block w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900 shadow-sm placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 disabled:bg-ink-50 disabled:text-ink-500";

export const inputErrorClasses = "border-red-400 focus:border-red-500 focus:ring-red-200";

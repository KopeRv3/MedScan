"use client";

// MedScan - Formulario de creacion de cuenta
//
// Componente de cliente porque gestiona el estado pendiente del envio. El alta
// real ocurre en el servidor, en la Server Action: nada de lo que hay aqui
// decide el rol ni concede acceso por si mismo.

import { useActionState } from "react";
import { registerAction, type RegisterState } from "./actions";
import { Alert, Field, inputClasses, inputErrorClasses } from "@/components/ui";

const initialState: RegisterState = {};

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Field
        label="Nombre completo"
        htmlFor="name"
        required
        error={state.errors?.name}
      >
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          defaultValue={state.values?.name ?? ""}
          aria-invalid={state.errors?.name ? true : undefined}
          aria-describedby={state.errors?.name ? "name-error" : undefined}
          className={`${inputClasses} ${state.errors?.name ? inputErrorClasses : ""}`}
          placeholder="Nombre y apellidos"
        />
      </Field>

      <Field
        label="Correo electronico"
        htmlFor="email"
        required
        error={state.errors?.email}
      >
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.values?.email ?? ""}
          aria-invalid={state.errors?.email ? true : undefined}
          aria-describedby={state.errors?.email ? "email-error" : undefined}
          className={`${inputClasses} ${state.errors?.email ? inputErrorClasses : ""}`}
          placeholder="nombre@ejemplo.org"
        />
      </Field>

      <Field
        label="Contrasena"
        htmlFor="password"
        required
        hint="Al menos 10 caracteres. No hay recuperacion de contraseña: guardala bien."
        error={state.errors?.password}
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={state.errors?.password ? true : undefined}
          aria-describedby={state.errors?.password ? "password-error" : undefined}
          className={`${inputClasses} ${state.errors?.password ? inputErrorClasses : ""}`}
        />
      </Field>

      <Field
        label="Repite la contraseña"
        htmlFor="passwordConfirmation"
        required
        error={state.errors?.passwordConfirmation}
      >
        <input
          id="passwordConfirmation"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={state.errors?.passwordConfirmation ? true : undefined}
          aria-describedby={
            state.errors?.passwordConfirmation ? "passwordConfirmation-error" : undefined
          }
          className={`${inputClasses} ${state.errors?.passwordConfirmation ? inputErrorClasses : ""}`}
        />
      </Field>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-ink-300"
      >
        {isPending ? "Creando la cuenta…" : "Crear cuenta"}
      </button>

      <p className="text-center text-xs text-ink-500">
        La cuenta te deja registrar y administrar tus propios perfiles. No veras
        los de otras personas, y nadie que escanee un código QR necesita cuenta.
      </p>
    </form>
  );
}

"use client";

// MedScan - Formulario de inicio de sesion
//
// Componente de cliente porque gestiona el estado pendiente del envio. La
// verificacion real de las credenciales ocurre en el servidor, en la Server
// Action; nada de lo que hay aqui concede acceso por si mismo.

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { Alert, Field, inputClasses, inputErrorClasses } from "@/components/ui";

const initialState: LoginState = {};

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {notice ? <Alert tone="info">{notice}</Alert> : null}

      {state.message ? <Alert tone="error">{state.message}</Alert> : null}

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
        error={state.errors?.password}
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.errors?.password ? true : undefined}
          aria-describedby={state.errors?.password ? "password-error" : undefined}
          className={`${inputClasses} ${state.errors?.password ? inputErrorClasses : ""}`}
        />
      </Field>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-ink-300"
      >
        {isPending ? "Verificando…" : "Iniciar sesión"}
      </button>

      <p className="text-center text-xs text-ink-500">
        El acceso esta reservado al personal autorizado. La consulta de
        emergencia mediante código QR no requiere iniciar sesión.
      </p>
    </form>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { ProfileForm } from "../ProfileForm";
import { createProfileAction } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo perfil",
};

/// Ruta bloqueante: exige sesion antes de renderizar el formulario.
export const instant = false;

/// Pagina de creacion de un perfil medico.
/// El formulario arranca completamente vacio: ningun campo clinico se prellena
/// con un valor por defecto, para no dar por confirmado un dato que nadie ha
/// declarado.
export default async function NewProfilePage() {
  await requireSession();

  return (
    <div className="space-y-6">
      <div>
        <nav className="text-sm text-ink-500" aria-label="Ruta de navegación">
          <Link href="/admin" className="hover:text-brand-700 hover:underline">
            Perfiles
          </Link>
          <span className="mx-2" aria-hidden="true">
            /
          </span>
          <span className="text-ink-700">Nuevo perfil</span>
        </nav>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-900">
          Nuevo perfil médico
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-600">
          Registra la información que quieras que aparezca en la vista de
          emergencia. Todos los campos salvo el nombre son opcionales: lo que
          dejes sin rellenar se mostrara como «No registrado», que es distinto de
          afirmar que la persona no tiene esa condicion.
        </p>
      </div>

      <ProfileForm mode="crear" action={createProfileAction} />
    </div>
  );
}

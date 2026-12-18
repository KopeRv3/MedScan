import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Card, CardBody } from "@/components/ui";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

// Las claves llegan por la URL (?motivo=...). NO llevan tilde a proposito: son
// identificadores, no texto para leer. Ponerles tilde romperia el aviso, porque
// proxy.ts y la accion de cierre construyen la URL con el valor sin tilde.
const NOTICES: Record<string, string> = {
  "sesion-requerida": "Necesitas iniciar sesión para acceder a la administración.",
  "cuenta-inactiva": "Tu cuenta fue desactivada. Contacta a un administrador.",
  "sesion-cerrada": "Tu sesión se cerró correctamente.",
};

/// Ruta bloqueante: lee el parametro `motivo` de la URL para mostrar el aviso
/// correspondiente.
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const motivo = typeof params.motivo === "string" ? params.motivo : undefined;
  const notice = motivo ? NOTICES[motivo] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size="lg" showTagline />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-900">
            Acceso administrativo
          </h1>
          <p className="mt-2 text-sm text-ink-600">
            Administra perfiles médicos y sus códigos QR.
          </p>
        </div>

        <Card>
          <CardBody className="py-6">
            <LoginForm notice={notice} />
          </CardBody>
        </Card>

        <p className="mt-6 text-center text-sm text-ink-500">
          <Link href="/" className="font-medium text-brand-700 hover:underline">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  );
}

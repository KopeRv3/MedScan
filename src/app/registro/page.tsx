import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Card, CardBody } from "@/components/ui";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Crear cuenta",
};

/// Ruta bloqueante: crea una cuenta y depende del estado del servidor, asi que
/// no debe prerenderizarse.
export const instant = false;

export default function RegisterPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size="lg" showTagline />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-900">
            Crear una cuenta
          </h1>
          <p className="mt-2 text-sm text-ink-600">
            Para registrar tu información médica y generar tu código QR.
          </p>
        </div>

        <Card>
          <CardBody className="py-6">
            <RegisterForm />
          </CardBody>
        </Card>

        <p className="mt-6 text-center text-sm text-ink-500">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Iniciar sesión
          </Link>
        </p>
      </div>
    </main>
  );
}

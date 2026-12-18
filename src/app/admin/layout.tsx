import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/app/login/actions";

/// Layout del area administrativa.
///
/// `requireSession` se ejecuta aqui, en el servidor, antes de renderizar
/// cualquier pagina hija. Aunque el middleware ya haya filtrado la peticion,
/// esta segunda comprobacion es la que garantiza que la cuenta sigue activa.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await requireSession();

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { name: true, email: true, role: true },
  });

  // La sesion es valida pero el usuario ya no existe (por ejemplo, fue
  // eliminado). Se cierra la sesion en lugar de mostrar una interfaz sin dueño.
  if (!user) redirect("/login?motivo=cuenta-inactiva");

  return (
    <div className="flex flex-1 flex-col">
      <header className="no-print border-b border-ink-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/admin"
            className="rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <Logo size="md" />
          </Link>

          <nav className="flex items-center gap-1" aria-label="Navegacion principal">
            <Link
              href="/admin"
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-100 hover:text-ink-900"
            >
              Perfiles
            </Link>
            <Link
              href="/admin/perfiles/nuevo"
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-100 hover:text-ink-900"
            >
              Nuevo perfil
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-ink-900">{user.name}</p>
              <p className="text-xs leading-tight text-ink-500">
                {user.role === "ADMIN" ? "Administrador" : "Operador"}
              </p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900"
              >
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="no-print border-t border-ink-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <p className="text-xs text-ink-500">
            MedScan registra y muestra información médica declarada por la persona
            o por quien la registra. No diagnostica, no prescribe tratamientos y
            no mide signos vitales. Ante una emergencia real, llama a los
            servicios de urgencia.
          </p>
        </div>
      </footer>
    </div>
  );
}

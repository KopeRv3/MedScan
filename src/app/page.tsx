import Link from "next/link";
import { Logo } from "@/components/Logo";

/// Portada publica de MedScan.
///
/// Es la unica pagina enlazada publicamente. No expone ningun listado de
/// perfiles ni ningun buscador: llegar a la vista de emergencia requiere el
/// token exacto que solo esta en la pulsera fisica.
///
/// Tampoco revela si hay sesion iniciada ni ofrece un enlace a la
/// administracion, para no anunciar su existencia a quien solo sigue el QR.

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-ink-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo size="lg" showTagline />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            Identificacion medica de emergencia, a un escaneo de distancia
          </h1>
          <p className="mt-4 text-lg text-ink-600">
            MedScan asocia una pulsera con codigo QR a un perfil medico. Quien
            atienda una emergencia puede escanear el codigo y ver de inmediato la
            informacion que la persona haya autorizado: alergias, enfermedades
            cronicas, medicamentos y contactos a los que llamar.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-ink-900">
              Para quien lleva la pulsera
            </h2>
            <p className="mt-2 text-sm text-ink-600">
              Un perfil unico con tu informacion medica y un codigo QR para
              imprimir. Puedes actualizar los datos cuando cambien y desactivar el
              enlace si pierdes la pulsera.
            </p>
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-ink-900">
              Para quien atiende la emergencia
            </h2>
            <p className="mt-2 text-sm text-ink-600">
              Escanear el codigo abre directamente la ficha, sin instalar nada y
              sin crear una cuenta. Las alergias aparecen destacadas y los
              telefonos se pueden marcar con un toque.
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-xl border border-brand-200 bg-brand-50 p-5">
          <h2 className="text-base font-semibold text-brand-900">
            Como acceder a un perfil
          </h2>
          <p className="mt-2 text-sm text-brand-900">
            Escanea el codigo QR de la pulsera con la camara del telefono. El
            enlace abre la ficha correspondiente. Si has llegado a esta pagina por
            otro motivo, no hay ningun listado publico de perfiles: el acceso
            requiere el codigo exacto de una pulsera.
          </p>
        </div>

        {/* Aviso de alcance, obligatorio por el diseno del sistema. */}
        <div className="mt-10 rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-base font-semibold text-ink-900">
            Que hace y que no hace MedScan
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-ink-800">Si hace</p>
              <ul className="mt-1.5 space-y-1 text-sm text-ink-600">
                <li>Registrar y administrar informacion medica declarada.</li>
                <li>Generar un codigo QR unico para cada perfil.</li>
                <li>Mostrar los datos autorizados en una emergencia.</li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-medium text-ink-800">No hace</p>
              <ul className="mt-1.5 space-y-1 text-sm text-ink-600">
                <li>No diagnostica ni recomienda tratamientos.</li>
                <li>No mide signos vitales ni se conecta a dispositivos.</li>
                <li>No sustituye a los servicios de urgencia.</li>
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-8 text-sm text-ink-500">
          El acceso a la administracion de perfiles esta reservado al personal
          autorizado.{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Iniciar sesion
          </Link>
        </p>
      </main>
    </div>
  );
}

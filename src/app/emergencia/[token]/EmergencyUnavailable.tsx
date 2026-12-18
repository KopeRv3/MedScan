// MedScan - Enlace de emergencia no disponible
//
// Se muestra cuando el token no existe, cuando el perfil esta deshabilitado o
// cuando el enlace fue revocado.
//
// IMPORTANTE: el mensaje es identico en los tres casos, a proposito. Si el
// sistema distinguiera "este perfil no existe" de "este perfil existe pero esta
// deshabilitado", cualquiera podria averiguar que identificadores corresponden
// a personas reales probando valores al azar.
//
// Tampoco se ofrece ningun camino hacia la administracion: quien llega aqui no
// tiene por que saber que existe un area de gestion.

import { Logo } from "@/components/Logo";

export function EmergencyUnavailable() {
  return (
    <div className="emergency-scale flex min-h-screen flex-col bg-ink-50">
      <header className="border-b border-ink-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Logo size="sm" />
          <span className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink-600 ring-1 ring-ink-200">
            Emergencia
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-10">
        <div className="w-full rounded-xl border border-ink-200 bg-white p-6 text-center shadow-sm">
          {/* Icono de aviso, decorativo: el texto ya transmite el mensaje. */}
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 ring-1 ring-amber-300"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-7 w-7 text-amber-700"
              focusable="false"
            >
              <path
                d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h1 className="mt-4 text-xl font-bold text-ink-900">
            Este enlace de emergencia no está disponible
          </h1>

          <p className="mt-3 text-base text-ink-600">
            El código QR escaneado no corresponde a un perfil activo en este
            momento. Puede que el enlace se haya desactivado, que la pulsera se
            haya reemplazado o que el código no sea válido.
          </p>

          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-left">
            <p className="text-sm font-semibold text-red-900">
              Si estás atendiendo una emergencia real
            </p>
            <p className="mt-1 text-sm text-red-900">
              No te bases únicamente en esta página. Contacta de inmediato a los
              servicios de urgencia de tu localidad e identifica a la persona por
              otros medios: la pulsera, su documentación o quienes la acompañan.
            </p>
          </div>

          <p className="mt-5 text-sm text-ink-500">
            Si eres el titular del perfil y esperabas ver tu información, revisa
            que el enlace siga habilitado desde la administración de MedScan.
          </p>
        </div>
      </main>
    </div>
  );
}

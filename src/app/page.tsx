import Link from "next/link";
import { Logo } from "@/components/Logo";
import {
  MedicalCrossWatermark,
  PrintQrIcon,
  RegisterIcon,
  ScanPhoneIcon,
  WristbandIllustration,
} from "@/components/Illustrations";

/// Portada publica de MedScan.
///
/// Esta escrita pensando en quien va a usarla: una persona mayor o su familia,
/// no alguien con conocimientos tecnicos. De ahi las decisiones de esta pagina:
///
///   - El acceso esta fijo arriba y no hay que buscarlo al final del documento.
///   - Cada paso lleva un icono grande, para que se entienda sin leer.
///   - Poco texto, y en cuerpo grande. Nada de letra pequena gris.
///
/// No expone ningun listado de perfiles ni ningun buscador: llegar a la vista
/// de emergencia requiere el token exacto que solo esta en la pulsera fisica.
///
/// En cambio, si anuncia el acceso de administracion y lo deja a la vista. Es
/// una decision explicita: ocultar el enlace no aportaba seguridad real (la
/// direccion /admin es conocida y el proxy la protege), y a cambio hacia la
/// pagina inutil para quien tiene que administrar, que es una persona mayor o
/// su familia. La proteccion de verdad esta en la sesion y en la autorizacion
/// del servidor, no en que el boton no se vea. El coste asumido es que quien
/// escanee un QR tambien descubre que existe un area de administracion.

/// Los tres pasos del producto. Se declaran como datos para que el bloque se
/// lea de un vistazo y anadir o reordenar un paso sea trivial.
const STEPS = [
  {
    Icon: RegisterIcon,
    title: "Registra los datos",
    description: "Nombre, alergias, medicamentos y a quién llamar.",
  },
  {
    Icon: PrintQrIcon,
    title: "Imprime la pulsera",
    description: "Descarga tu código QR y llévalo contigo.",
  },
  {
    Icon: ScanPhoneIcon,
    title: "Muéstrala si hace falta",
    description: "Quien te atienda lo escanea y ve tu información.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* ------------------------------------------------------------------ */}
      {/* Encabezado fijo                                                     */}
      {/* ------------------------------------------------------------------ */}
      {/* `sticky` mantiene el acceso siempre a la vista. Es la razón
          principal de que esta página sea mas facil de usar: el boton no se
          pierde al desplazarse. */}
      <header className="sticky top-0 z-20 border-b border-ink-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo size="md" />

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {/* Icono de acceso: una llave, para que el boton se reconozca por
                su forma y no solo por su texto. */}
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="8" cy="15" r="4" />
              <path d="m10.8 12.2 8-8M17 6l2.5 2.5M14.5 8.5 17 11" />
            </svg>
            Iniciar sesión
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* ---------------------------------------------------------------- */}
        {/* Presentacion                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white">
          {/* Cruz decorativa de fondo. Es solo ambientacion médica; queda por
              debajo del contenido y no aporta información. */}
          <MedicalCrossWatermark className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 text-brand-100" />

          <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-ink-900 sm:text-4xl lg:text-[2.75rem]">
                Tu información médica,{" "}
                <span className="text-brand-600">siempre a mano</span>
              </h1>

              <p className="mt-5 max-w-md text-xl leading-relaxed text-ink-700">
                Una pulsera con código QR que muestra tus datos importantes en
                una emergencia.
              </p>

              {/* Dos acciones, no una: quien llega por primera vez no tiene
                  cuenta, y hasta ahora no habia ninguna forma de crearla. Se
                  ofrecen juntas porque separarlas obliga a adivinar que el
                  registro existe.
                  Ojo al contarlas: la página tiene dos enlaces a /login (este
                  y el de la cabecera) mas este de /registro. */}
              <div className="mt-8 flex flex-col items-start gap-3">
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <Link
                    href="/login"
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-7 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:w-auto"
                  >
                    Iniciar sesión
                  </Link>

                  <Link
                    href="/registro"
                    className="inline-flex w-full items-center justify-center rounded-xl border border-ink-300 bg-white px-7 py-4 text-lg font-semibold text-ink-800 shadow-sm transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:w-auto"
                  >
                    Crear cuenta
                  </Link>
                </div>

                <p className="text-base text-ink-600">
                  Crea una cuenta para registrar tu información médica y generar
                  tu pulsera.
                </p>
              </div>
            </div>

            {/* La ilustracion ocupa el lado derecho en pantallas grandes y
                pasa arriba en movil, para que lo primero que se vea sea el
                producto. */}
            <div className="order-first lg:order-last">
              <WristbandIllustration className="mx-auto w-full max-w-md" />
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Como funciona                                                     */}
        {/* ---------------------------------------------------------------- */}
        <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
          <h2 className="text-center text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            Cómo funciona
          </h2>

          <ol className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-6">
            {STEPS.map(({ Icon, title, description }, index) => (
              <li key={title} className="flex flex-col items-center text-center">
                {/* El número y el icono van juntos: el número ordena los pasos
                    y el icono dice de que va cada uno sin necesidad de leer. */}
                <div className="relative">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-50 ring-2 ring-brand-200">
                    <Icon className="h-12 w-12 text-brand-700" />
                  </div>
                  <span
                    className="absolute -right-1 -top-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white ring-4 ring-white"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-semibold text-ink-900">{title}</h3>
                <p className="mt-2 max-w-xs text-lg leading-relaxed text-ink-600">
                  {description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Alcance                                                           */}
        {/* ---------------------------------------------------------------- */}
        {/* Se mantiene el aviso, pero en una sola linea y sin caja: es
            información necesaria, no el mensaje principal de la página. */}
        <section className="border-t border-ink-200 bg-ink-50">
          <div className="mx-auto max-w-3xl px-4 py-8 text-center sm:px-6">
            <p className="text-lg leading-relaxed text-ink-600">
              MedScan guarda y muestra la información que tú registras. No
              diagnostica ni sustituye a los servicios de urgencia.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

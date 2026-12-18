import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "MedScan",
    template: "%s · MedScan",
  },
  description:
    "MedScan: identificación médica mediante códigos QR. Registro, administración y consulta de información médica de emergencia.",
  applicationName: "MedScan",
  // El icono de la pantalla de inicio en iOS y el favicon NO se declaran aqui:
  // Next.js los detecta por convencion de archivo y emite las etiquetas <link>
  // el solo. Los archivos son src/app/apple-icon.png, src/app/icon.png y
  // src/app/favicon.ico, y los genera scripts/generate-icons.mjs.
  //
  // `apple-mobile-web-app-capable` hace que iOS abra la pagina a pantalla
  // completa al anclarla, sin la barra de Safari. Es lo que se espera de una
  // app medica a la que se llega escaneando un QR.
  appleWebApp: {
    capable: true,
    title: "MedScan",
    statusBarStyle: "default",
  },
  // La aplicacion no debe aparecer en buscadores: sus URL de emergencia llevan
  // un token que, si se indexara, quedaria publicado de forma permanente en
  // resultados de busqueda y en cache de terceros.
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  formatDetection: {
    telephone: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Color medido del fondo del logotipo (#306f93), no un valor inventado: la
  // barra del navegador en el telefono queda del mismo azul que el icono.
  themeColor: "#306f93",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-ink-50 text-ink-900">
        {children}
      </body>
    </html>
  );
}

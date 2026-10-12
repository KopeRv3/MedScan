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
    "MedScan: identificacion medica mediante codigos QR. Registro, administracion y consulta de informacion medica de emergencia.",
  applicationName: "MedScan",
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
  themeColor: "#1a6fd4",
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

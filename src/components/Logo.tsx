// MedScan - Logotipo
//
// La marca es la imagen original del proyecto: una pulsera medica con una cruz
// y ondas de escaneo sobre fondo azul. Se usa el mismo archivo en toda la
// aplicacion para que no haya dos versiones del logotipo conviviendo.
//
// El archivo vive en `public/medscan-logo.png` y lo genera
// `scripts/generate-icons.mjs` a partir del original, en el mismo paso que crea
// los iconos del telefono. Asi la marca del icono y la de la pagina no pueden
// separarse.

import Image from "next/image";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <Image
      src="/medscan-logo.png"
      alt=""
      width={96}
      height={96}
      // Decorativo: el nombre "MedScan" va justo al lado en texto, asi que
      // describir la imagen otra vez solo estorbaria a un lector de pantalla.
      aria-hidden="true"
      // El logotipo aparece en la cabecera de todas las pantallas: conviene que
      // este en la primera carga y no provoque un salto de maquetacion.
      priority
      className={`${className} rounded-lg object-cover`}
    />
  );
}

export function Logo({
  size = "md",
  showTagline = false,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}) {
  const textSize = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  }[size];

  const markSize = {
    sm: "h-7 w-7",
    md: "h-8 w-8",
    lg: "h-11 w-11",
  }[size];

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={markSize} />
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-semibold tracking-tight text-ink-900`}>
          Med<span className="text-brand-600">Scan</span>
        </span>
        {showTagline ? (
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            Identificación médica
          </span>
        ) : null}
      </span>
    </span>
  );
}

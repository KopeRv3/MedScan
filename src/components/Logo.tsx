// MedScan - Logotipo textual
//
// El enunciado pide un logotipo textual, no una imagen. Se construye con SVG
// en linea para que herede el color del contexto, se vea nitido en cualquier
// pantalla y no requiera una peticion de red adicional.

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="currentColor" />
      {/* Cruz medica */}
      <path
        d="M14 7h4v7h7v4h-7v7h-4v-7H7v-4h7V7Z"
        fill="#ffffff"
      />
    </svg>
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
    lg: "h-10 w-10",
  }[size];

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={`${markSize} text-brand-600`} />
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-semibold tracking-tight text-ink-900`}>
          Med<span className="text-brand-600">Scan</span>
        </span>
        {showTagline ? (
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            Identificacion medica
          </span>
        ) : null}
      </span>
    </span>
  );
}

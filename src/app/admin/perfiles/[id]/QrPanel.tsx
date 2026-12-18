"use client";

// MedScan - Panel del codigo QR
//
// Muestra el codigo QR generado por el servidor y ofrece su descarga en PNG y
// SVG, ademas de la impresion directa. No interviene en la generacion: recibe
// la imagen ya construida como data URL.
//
// Se separa en un componente de cliente unicamente por los botones de descarga
// y de copiar al portapapeles, que necesitan JavaScript. El QR en si ya viene
// renderizado desde el servidor.

import { useState } from "react";
import { Alert } from "@/components/ui";

export function QrPanel({
  profileId,
  internalCode,
  emergencyUrl,
  qrDataUrl,
  isActive,
}: {
  profileId: string;
  internalCode: string;
  emergencyUrl: string;
  qrDataUrl: string;
  isActive: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const pngHref = `/api/perfiles/${profileId}/qr?formato=png`;
  const svgHref = `/api/perfiles/${profileId}/qr?formato=svg`;

  async function copyUrl() {
    setCopyError(false);
    try {
      // `navigator.clipboard` solo existe en contextos seguros (HTTPS o
      // localhost). Si no esta disponible se avisa en lugar de fallar en
      // silencio.
      if (!navigator.clipboard) throw new Error("Portapapeles no disponible");
      await navigator.clipboard.writeText(emergencyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <div className="space-y-4">
      {!isActive ? (
        <Alert tone="warning" title="El enlace esta deshabilitado">
          El código QR se puede descargar, pero quien lo escanee vera un aviso de
          que el enlace no esta disponible. Activa la consulta publica para que
          funcione.
        </Alert>
      ) : null}

      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {/* El QR se muestra sobre fondo blanco con margen: un QR pegado a un
            borde o sobre fondo de color falla en muchos lectores. */}
        <div className="shrink-0 rounded-lg border border-ink-200 bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- es una data
              URL ya generada en el servidor; next/image no aporta nada aquí y
              anadiria una capa de optimizacion innecesaria. */}
          <img
            src={qrDataUrl}
            alt={`Codigo QR del perfil ${internalCode}`}
            width={200}
            height={200}
            className="h-[200px] w-[200px]"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm font-medium text-ink-800">Enlace de emergencia</p>
            <p className="mt-1 break-all rounded-lg bg-ink-50 px-3 py-2 font-mono text-xs text-ink-700 ring-1 ring-ink-200">
              {emergencyUrl}
            </p>
            <p className="mt-1.5 text-xs text-ink-500">
              Este es el único contenido del código QR. No incluye nombre,
              enfermedades, medicamentos ni ningún otro dato médico.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* `download` hace que el navegador descargue el archivo en lugar
                de abrirlo. La descarga la sirve una ruta del propio servidor,
                con la resolucion y el formato ya preparados para imprimir. */}
            <a
              href={pngHref}
              download={`medscan-${internalCode}.png`}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
            >
              Descargar PNG
            </a>
            <a
              href={svgHref}
              download={`medscan-${internalCode}.svg`}
              className="inline-flex items-center gap-2 rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
            >
              Descargar SVG
            </a>
            <button
              type="button"
              onClick={copyUrl}
              className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
            >
              {copied ? "Enlace copiado" : "Copiar enlace"}
            </button>
          </div>

          <p className="text-xs text-ink-500">
            PNG a 1024 px, adecuado para imprimir la pulsera. SVG es vectorial y
            se puede escalar a cualquier tamano sin perder nitidez.
          </p>

          {copied ? <Alert tone="success">Enlace copiado al portapapeles.</Alert> : null}
          {copyError ? (
            <Alert tone="error">
              No se pudo copiar automaticamente. Selecciona el enlace de arriba y
              copialo manualmente.
            </Alert>
          ) : null}
        </div>
      </div>
    </div>
  );
}

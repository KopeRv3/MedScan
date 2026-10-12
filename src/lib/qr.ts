// MedScan - Generacion nativa de codigos QR
//
// El QR se genera dentro de la aplicacion con la libreria `qrcode`. No se
// depende de ninguna pagina web externa ni de ningun servicio de terceros.
//
// PRINCIPIO DE PRIVACIDAD: el contenido del QR es UNICAMENTE una URL. No
// incluye nombre, enfermedades, medicamentos ni ningun otro dato medico. Quien
// fotografíe la pulsera obtiene un enlace, no informacion clinica.

import QRCode from "qrcode";

/// Nivel de correccion de errores. "H" tolera hasta un 30 % del codigo
/// danado o cubierto, algo probable en una pulsera que se lleva puesta a
/// diario y se raya con facilidad. A cambio produce una matriz mas densa.
const ERROR_CORRECTION_LEVEL = "H" as const;

/// Resolucion de la imagen PNG. 1024 px es suficiente para imprimir la
/// pulsera a unos 8-10 cm de ancho con calidad aceptable.
const PNG_WIDTH_PX = 1024;

/// Margen en modulos. El estandar exige un area de silencio minima de 4
/// modulos para que un lector pueda distinguir el codigo del fondo.
const QUIET_ZONE_MODULES = 4;

/// Construye la URL publica que se graba en el codigo QR.
///
/// En desarrollo local, APP_BASE_URL debe apuntar a la IP de la red local
/// (por ejemplo http://192.168.1.50:3000) para que un telefono pueda abrirla.
/// Con "localhost" el enlace solo funciona en la propia computadora.
export function buildEmergencyUrl(publicToken: string): string {
  const baseUrl = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${baseUrl}/emergencia/${publicToken}`;
}

/// Genera el codigo QR como PNG en memoria. Apto para descargar e imprimir.
export async function generateQrPng(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    errorCorrectionLevel: ERROR_CORRECTION_LEVEL,
    width: PNG_WIDTH_PX,
    margin: QUIET_ZONE_MODULES,
    color: {
      // Maximo contraste: negro puro sobre blanco puro. Un QR con colores
      // claros o invertido falla en muchos lectores de telefonos.
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

/// Genera el codigo QR como SVG vectorial. Al no tener pixeles se puede
/// escalar al tamano exacto de la pulsera sin perder nitidez.
export async function generateQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: ERROR_CORRECTION_LEVEL,
    margin: QUIET_ZONE_MODULES,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

/// Genera el QR como data URL para incrustarlo directamente en el HTML del
/// panel de administracion, sin una peticion adicional.
export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: ERROR_CORRECTION_LEVEL,
    width: 512,
    margin: QUIET_ZONE_MODULES,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

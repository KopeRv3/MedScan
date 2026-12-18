// MedScan - Ilustraciones de la portada
//
// Se dibujan como SVG en linea, no como archivos de imagen. Ventajas para este
// caso concreto:
//   - No hay peticiones de red ni archivos que se puedan romper o faltar.
//   - Se ven nitidas en cualquier tamano y en pantallas de alta densidad, algo
//     que importa cuando la pagina la lee una persona mayor en un telefono.
//   - Heredan el color del contexto, asi que respetan la paleta medica sin
//     duplicar valores.
//
// Son decorativas: llevan `aria-hidden` y el texto de al lado es el que
// transmite la informacion. Un lector de pantalla no necesita que se le
// describa un dibujo.

// ---------------------------------------------------------------------------
// Codigo QR reconocible
// ---------------------------------------------------------------------------

/// Patron de modulos del QR, 25x25. "1" es modulo oscuro.
///
/// No es un codigo valido ni pretende serlo: es una ilustracion. Lo que si
/// respeta son los tres cuadrados de posicion de las esquinas, porque son la
/// senal visual que hace que cualquiera lo identifique como un codigo QR de
/// un vistazo.
///
/// Cada fila tiene exactamente 25 caracteres, compuestos como
/// 7 (posicion) + 1 (separador) + 9 (datos) + 1 (separador) + 7 (posicion).
const QR_PATTERN = [
  "1111111010110010101111111",
  "1000001001101001101000001",
  "1011101011010010101011101",
  "1011101000110110001011101",
  "1011101010101101001011101",
  "1000001001011010101000001",
  "1111111010010011001111111",
  "0000000001101001000000000",
  "1101011010011001000110011",
  "0110010001010110101001101",
  "1011010011100101000010110",
  "0100101000110010101101001",
  "1101100010101001100110010",
  "0010011001001110001001100",
  "1001101011010010100101011",
  "0110100001100101101010010",
  "1011001010011010000101100",
  "0000000001101001001101001",
  "1111111010011001000110010",
  "1000001001010110101001100",
  "1011101011100101000101011",
  "1011101000110010101010010",
  "1011101010101001101101001",
  "1000001001001110000110010",
  "1111111011010010101001100",
];

/// Matriz de modulos del QR, sin el marco ni el fondo.
function QrModules({
  originX,
  originY,
  moduleSize,
  color,
}: {
  originX: number;
  originY: number;
  moduleSize: number;
  color: string;
}) {
  const rects: { x: number; y: number; key: string }[] = [];

  QR_PATTERN.forEach((row, rowIndex) => {
    [...row].forEach((cell, colIndex) => {
      if (cell !== "1") return;
      rects.push({
        x: originX + colIndex * moduleSize,
        y: originY + rowIndex * moduleSize,
        key: `${rowIndex}-${colIndex}`,
      });
    });
  });

  return (
    <g fill={color}>
      {rects.map((rect) => (
        <rect
          key={rect.key}
          x={rect.x.toFixed(2)}
          y={rect.y.toFixed(2)}
          width={moduleSize.toFixed(2)}
          height={moduleSize.toFixed(2)}
        />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Ilustracion principal: la pulsera con su codigo QR
// ---------------------------------------------------------------------------

/// Pulsera de identificacion con el codigo QR y un marco de escaneo.
/// Comunica el producto completo de un vistazo: que es una pulsera, que lleva
/// un codigo, y que el codigo se escanea.
export function WristbandIllustration({ className = "" }: { className?: string }) {
  // Geometria del QR dentro de la tarjeta blanca.
  const qrSize = 72;
  const moduleSize = qrSize / 25;
  const cardX = 88;
  const cardY = 48;
  const cardSize = 84;
  const qrOriginX = cardX + (cardSize - qrSize) / 2;
  const qrOriginY = cardY + (cardSize - qrSize) / 2;

  return (
    <svg
      viewBox="0 0 260 180"
      className={className}
      role="img"
      aria-label="Pulsera con un código QR que se escanea con el teléfono"
    >
      {/* Sombra suave que separa la pulsera del fondo. */}
      <ellipse cx="130" cy="158" rx="104" ry="9" fill="#1f2430" opacity="0.07" />

      {/* Correa de la pulsera. */}
      <rect x="14" y="52" width="232" height="76" rx="38" fill="#d9edff" />
      <rect
        x="14"
        y="52"
        width="232"
        height="76"
        rx="38"
        fill="none"
        stroke="#8ecdff"
        strokeWidth="2"
      />

      {/* Hebilla, para que se lea como pulsera y no como una tarjeta. */}
      <rect x="26" y="70" width="34" height="40" rx="10" fill="#bce0ff" />
      <circle cx="43" cy="83" r="3" fill="#59b0ff" />
      <circle cx="43" cy="97" r="3" fill="#59b0ff" />

      {/* Tarjeta blanca con el código. */}
      <rect
        x={cardX}
        y={cardY}
        width={cardSize}
        height={cardSize}
        rx="8"
        fill="#ffffff"
        stroke="#b0b8c8"
        strokeWidth="1.5"
      />
      <QrModules
        originX={qrOriginX}
        originY={qrOriginY}
        moduleSize={moduleSize}
        color="#1f2430"
      />

      {/* Marco de escaneo: cuatro esquinas. Es el simbolo universal de
          "apunta la camara aquí", y evita tener que explicarlo con texto. */}
      <g stroke="#1a6fd4" strokeWidth="3.5" strokeLinecap="round" fill="none">
        <path d={`M${cardX - 9} ${cardY + 6} v-6 a9 9 0 0 1 9 -9 h6`} />
        <path
          d={`M${cardX + cardSize - 6} ${cardY - 9} h6 a9 9 0 0 1 9 9 v6`}
        />
        <path
          d={`M${cardX + cardSize + 9} ${cardY + cardSize - 6} v6 a9 9 0 0 1 -9 9 h-6`}
        />
        <path d={`M${cardX + 6} ${cardY + cardSize + 9} h-6 a9 9 0 0 1 -9 -9 v-6`} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Iconos de los pasos
// ---------------------------------------------------------------------------

/// Trazo comun a todos los iconos de paso: mismo grosor y mismas terminaciones
/// para que el conjunto se vea como una familia y no como piezas sueltas.
const iconStroke = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/// Paso 1: registrar los datos en una ficha medica.
export function RegisterIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <g {...iconStroke}>
        {/* Ficha */}
        <rect x="9" y="6" width="26" height="34" rx="4" />
        {/* Cruz médica */}
        <path d="M22 15v8M18 19h8" strokeWidth="2.6" />
        {/* Lineas de texto */}
        <path d="M15 29h14M15 34h9" />
      </g>
    </svg>
  );
}

/// Paso 2: descargar o imprimir el codigo para la pulsera.
export function PrintQrIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <g {...iconStroke}>
        {/* Cuadrado del código */}
        <rect x="8" y="7" width="16" height="16" rx="2.5" />
        <path d="M12 11h3v3h-3zM17 16h3v3h-3z" strokeWidth="1.6" />
        {/* Flecha de descarga */}
        <path d="M36 8v13M30.5 16.5 36 22l5.5-5.5" strokeWidth="2.4" />
        {/* Hoja saliendo de una impresora */}
        <path d="M11 30h20a4 4 0 0 1 4 4v6H11z" />
        <path d="M18 30v-5h12v5" />
      </g>
    </svg>
  );
}

/// Paso 3: escanear con el telefono en una emergencia.
export function ScanPhoneIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <g {...iconStroke}>
        {/* Telefono */}
        <rect x="13" y="5" width="22" height="38" rx="4" />
        {/* Esquinas del visor de escaneo */}
        <path d="M18 18v-3h3M30 18v-3h-3M18 30v3h3M30 30v3h-3" strokeWidth="2.4" />
        {/* Linea de escaneo */}
        <path d="M19 24h10" stroke="#1a6fd4" strokeWidth="2.6" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Marca de agua decorativa del encabezado
// ---------------------------------------------------------------------------

/// Cruz medica suave para el fondo. Es puramente decorativa y queda por
/// debajo del contenido, nunca por encima.
export function MedicalCrossWatermark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z"
        fill="currentColor"
      />
    </svg>
  );
}

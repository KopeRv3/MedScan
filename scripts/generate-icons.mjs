// Genera los iconos de la aplicacion a partir del logotipo original.
//
// De donde sale la imagen:
//   El original es un cuadrado de 1024x1024 con el fondo ya a sangre, asi que
//   sirve tal cual para el icono de la pantalla de inicio del telefono.
//
// Por que hay varios tamanios:
//   - `src/app/apple-icon.png` (180x180): lo usa iOS al anadir la pagina a la
//     pantalla de inicio. Sin este archivo, iOS muestra una captura de la pagina
//     o una letra generica. Es justo lo que pedia el usuario.
//   - `src/app/icon.png` (512x512): lo usan los navegadores de escritorio y
//     Android.
//   - `src/app/favicon.ico` (32x32): la pestana del navegador.
//   - `public/medscan-logo.png`: para usarlo dentro de la propia pagina. El
//     nombre debe coincidir EXACTAMENTE con el que pide src/components/Logo.tsx;
//     si no, la imagen da 404 y la cabecera se queda sin marca.
//
// Los tres primeros no se referencian desde el codigo: Next.js los detecta por
// el nombre del archivo y emite las etiquetas <link> el solo. Por eso viven en
// `src/app/` y no en `public/`.
//
// El original vive en `assets/`, fuera de `src/`, para no mezclarlo con el
// codigo de la aplicacion.
import sharp from "sharp";
import { mkdirSync, statSync, renameSync } from "node:fs";
import { dirname } from "node:path";

const ORIGEN = "assets/medscan-logo.png";

const SALIDAS = [
  { ruta: "src/app/apple-icon.png", lado: 180 },
  { ruta: "src/app/icon.png", lado: 512 },
  { ruta: "src/app/favicon.ico", lado: 32 },
  { ruta: "public/medscan-logo.png", lado: 512 },
];

async function generar() {
  for (const salida of SALIDAS) {
    mkdirSync(dirname(salida.ruta), { recursive: true });

    // `fit: "cover"` garantiza un cuadrado exacto: si el original no lo fuera,
    // recortaria el centro en lugar de deformarlo, que es lo correcto en un
    // icono.
    const imagen = await sharp(ORIGEN)
      .resize(salida.lado, salida.lado, { fit: "cover", position: "center" })
      .png({ compressionLevel: 9 })
      .toBuffer();

    // sharp no sabe escribir .ico. Se escribe el PNG y se renombra: los
    // navegadores actuales identifican el formato por el contenido, no por la
    // extension, asi que un PNG llamado .ico funciona.
    if (salida.ruta.endsWith(".ico")) {
      const temporal = salida.ruta.replace(/\.ico$/, ".tmp.png");
      await sharp(imagen).toFile(temporal);
      renameSync(temporal, salida.ruta);
    } else {
      await sharp(imagen).toFile(salida.ruta);
    }

    const kb = (statSync(salida.ruta).size / 1024).toFixed(1);
    console.log(`  ${salida.ruta}  ${salida.lado}x${salida.lado}  ${kb} KB`);
  }
}

generar().catch((error) => {
  console.error(`\n  ERROR al generar los iconos: ${error.message}\n`);
  process.exit(1);
});

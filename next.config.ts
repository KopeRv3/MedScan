import type { NextConfig } from "next";

// MedScan - Configuracion de Next.js
//
// Aqui viven los dos ajustes que controlan desde que origenes se puede usar la
// aplicacion. Son mecanismos DISTINTOS y conviene no confundirlos, porque
// gobiernan cosas diferentes.

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  // ---------------------------------------------------------------------------
  // 1. Origenes permitidos por el SERVIDOR DE DESARROLLO
  // ---------------------------------------------------------------------------
  // El servidor de desarrollo rechaza por defecto las peticiones cuyo origen no
  // es localhost ni el hostname con el que se arranco: responde al navegador con
  // errores e impide incluso la recarga en caliente.
  //
  // Esto importa porque probar el QR obliga a abrir la aplicacion desde otra
  // maquina: el telefono entra por la IP de la red local, o por un tunel si la
  // demostracion es fuera de casa. Sin estas entradas, la ficha puede llegar a
  // cargar (es HTML del servidor) pero los recursos de desarrollo fallan.
  //
  // Necesita el hostname SOLO, sin esquema y sin puerto.
  //
  // No afecta a produccion: esta opcion existe unicamente en `next dev`.
  allowedDevOrigins: [
    // Red local. El patron `*` cubre un unico tramo del hostname, asi que hay
    // que listar las dos variantes: con y sin el cuarto grupo.
    "192.168.*.*",
    // Tuneeles habituales para una demostracion fuera de la red local.
    "*.ngrok-free.app",
    "*.ngrok.io",
    "*.trycloudflare.com",
    "*.loca.lt",
  ],

  experimental: {
    // -------------------------------------------------------------------------
    // 2. Origenes permitidos para las SERVER ACTIONS
    // -------------------------------------------------------------------------
    // Next.js compara el origen de cada Server Action con el host de la
    // aplicacion para defenderse de CSRF. Detras de un proxy o un tunel, el host
    // que ve la aplicacion es el del proxy y el origen del navegador es el del
    // dominio publico; sin coincidencia, la accion se rechaza.
    //
    // Afecta sobre todo al acceso: el formulario de registro y el de login son
    // Server Actions. Por eso, sin esto, una sesion iniciada desde un tunel
    // puede fallar de forma confusa ("no pudimos iniciar sesion") aunque las
    // credenciales sean correctas.
    //
    // Se aplica SOLO a desarrollo. En produccion, Vercel y la plataforma fijan el
    // host correcto y no hace falta ninguna entrada; ademas, la configuracion por
    // entorno mantiene esto fuera del despliegue.
    //
    // A diferencia del anterior, aqui SI hace falta el puerto cuando la URL lo
    // lleva.
    serverActions: {
      allowedOrigins:
        process.env.NODE_ENV === "development"
          ? [
              "192.168.*.*:3000",
              "*.ngrok-free.app",
              "*.ngrok.io",
              "*.trycloudflare.com",
              "*.loca.lt",
            ]
          : [],
    },
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

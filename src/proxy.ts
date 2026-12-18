// MedScan - Proxy de proteccion de rutas
//
// Primera barrera: impide que una peticion a /admin llegue siquiera a la pagina
// si no trae una sesion valida. Se ejecuta antes del renderizado.
//
// IMPORTANTE: esto NO es la unica proteccion. Es una optimizacion para no
// gastar trabajo renderizando una pagina que se va a rechazar. La autorizacion
// real (que un OPERATOR no edite perfiles ajenos) se comprueba en el servidor,
// en cada pagina y en cada Server Action, porque el proxy no conoce la
// propiedad de cada perfil.
//
// Nota: en Next.js 16 este archivo se llamaba `middleware.ts`; la convencion
// vigente es `proxy.ts`.

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Un usuario ya autenticado no necesita el formulario de acceso ni el de
  // registro: en ambos casos se le lleva a la administracion.
  if (pathname === "/login" || pathname === "/registro") {
    if (session) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("motivo", "sesion-requerida");
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Solo se protege el area administrativa. Las rutas publicas
  // (/emergencia/*, /, /login, /registro) quedan fuera del middleware a
  // proposito: la vista de emergencia debe responder sin sesion y con la menor
  // latencia posible, y no conviene que pase por ninguna capa de autenticacion.
  //
  // /login y /registro si figuran aqui, pero solo para lo contrario: desviar a
  // /admin a quien ya tiene sesion, sin llegar a renderizarles el formulario.
  matcher: ["/admin/:path*", "/login", "/registro"],
};

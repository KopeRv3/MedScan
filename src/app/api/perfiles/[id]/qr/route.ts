// MedScan - Descarga del codigo QR
//
// Sirve la imagen del QR en PNG o SVG. La generacion ocurre aqui, en el
// servidor, con la libreria `qrcode`: no se depende de ninguna pagina web
// externa ni de ningun servicio de terceros.
//
// Esta ruta tambien esta protegida: descargar el QR de un perfil equivale a
// obtener la llave de acceso a sus datos de emergencia, asi que exige sesion y
// autorizacion sobre el perfil, igual que el resto de la administracion.

import { NextResponse, type NextRequest } from "next/server";
import { canManageProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildEmergencyUrl, generateQrPng, generateQrSvg } from "@/lib/qr";
import { getCurrentSession } from "@/lib/session";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/perfiles/[id]/qr">,
) {
  // -------------------------------------------------------------------------
  // Autorizacion
  // -------------------------------------------------------------------------
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Necesitas iniciar sesión para descargar el código QR." },
      { status: 401 },
    );
  }

  const { id } = await params;

  const profile = await prisma.profile.findUnique({
    where: { id },
    select: { id: true, ownerId: true, publicToken: true, internalCode: true },
  });

  // Se responde 404 tanto si el perfil no existe como si no hay autorizacion,
  // para no revelar la existencia de perfiles ajenos.
  if (!profile || !canManageProfile(session, profile.ownerId)) {
    return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  }

  // -------------------------------------------------------------------------
  // Formato solicitado
  // -------------------------------------------------------------------------
  const formato = request.nextUrl.searchParams.get("formato") ?? "png";
  if (formato !== "png" && formato !== "svg") {
    return NextResponse.json(
      { error: "Formato no válido. Usa «png» o «svg»." },
      { status: 400 },
    );
  }

  const url = buildEmergencyUrl(profile.publicToken);
  const safeCode = profile.internalCode.replace(/[^A-Za-z0-9_-]/g, "");

  try {
    if (formato === "svg") {
      const svg = await generateQrSvg(url);

      return new NextResponse(svg, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          // `attachment` fuerza la descarga en lugar de mostrar la imagen en el
          // navegador, que es lo que se espera de un boton de descarga.
          "Content-Disposition": `attachment; filename="medscan-${safeCode}.svg"`,
          // El QR se puede cachear en el navegador, pero nunca en proxies
          // intermedios: la imagen contiene la llave de acceso a datos medicos.
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const png = await generateQrPng(url);

    return new NextResponse(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="medscan-${safeCode}.png"`,
        "Cache-Control": "private, max-age=300",
        "Content-Length": String(png.length),
      },
    });
  } catch (error) {
    console.error("[MedScan] Error al generar el código QR:", error);
    return NextResponse.json(
      { error: "No se pudo generar el código QR. Intentalo de nuevo." },
      { status: 500 },
    );
  }
}

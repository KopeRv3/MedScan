// MedScan - Acciones de autenticacion
//
// Server Actions de inicio y cierre de sesion. Toda la logica de verificacion
// vive en el servidor: el navegador solo envia el correo y la contrasena.

"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/session";
import { fieldErrors, loginSchema } from "@/lib/validation";

export type LoginState = {
  errors?: Record<string, string>;
  message?: string;
};

/// Inicia sesion.
///
/// El mensaje de error es deliberadamente identico tanto si el correo no
/// existe como si la contrasena es incorrecta. Un mensaje mas preciso permitiria
/// averiguar que correos estan registrados en el sistema.
export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error) };
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, role: true, isActive: true },
  });

  // Se verifica la contrasena incluso cuando el usuario no existe, comparando
  // contra un hash señuelo. Sin esto, el tiempo de respuesta revelaria si un
  // correo esta registrado aunque el mensaje de error sea el mismo.
  const storedHash =
    user?.passwordHash ??
    "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const passwordMatches = await verifyPassword(password, storedHash);

  if (!user || !passwordMatches) {
    return {
      message:
        "No pudimos iniciar sesion. Verifica tu correo y tu contrasena, e intentalo de nuevo.",
    };
  }

  if (!user.isActive) {
    return {
      message: "Esta cuenta esta desactivada. Contacta a un administrador del sistema.",
    };
  }

  const { token, expiresAt } = await createSessionToken({
    userId: user.id,
    role: user.role,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));

  redirect("/admin");
}

/// Cierra la sesion y elimina la cookie.
export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login?motivo=sesion-cerrada");
}

// MedScan - Acciones del registro publico
//
// Alta de una cuenta desde la pagina publica /registro.
//
// Decision de diseno: el registro esta ABIERTO y siempre crea un OPERATOR.
//
//   - Abierto: cualquiera con el enlace puede crearse una cuenta. Es lo que
//     permite que una familia registre su propio perfil sin depender de que un
//     administrador se lo cree a mano.
//   - OPERATOR siempre: el formulario NO admite rol. Un OPERATOR solo ve y
//     administra los perfiles que el mismo creo, asi que registrarse no da
//     acceso a los datos de nadie mas. Si el rol se aceptara desde el
//     formulario, cualquiera podria declararse ADMIN y ver todos los perfiles.
//
// Consecuencia asumida: el registro revela si un correo ya tiene cuenta (hay que
// decirlo, no hay otra forma de que la persona entienda el error). Es una tensión
// con el cuidado del login, que si oculta si un correo existe. Queda anotado en
// el README como riesgo declarado, no como descuido.

"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/session";
import { fieldErrors, registerSchema } from "@/lib/validation";

export type RegisterState = {
  errors?: Record<string, string>;
  message?: string;
  /// Valores que el formulario debe volver a mostrar tras un rechazo.
  ///
  /// React resetea los campos no controlados en cuanto termina una accion de
  /// formulario. Sin devolverlos, quien se equivoque al repetir la contrasena
  /// pierde tambien el nombre y el correo que ya habia escrito, y tiene que
  /// teclearlo todo otra vez.
  ///
  /// La contrasena NO se devuelve nunca: no debe viajar de vuelta al navegador
  /// dentro del estado del formulario.
  values?: { name?: string; email?: string };
};

/// Lee un campo de texto del formulario sin lanzar si viene vacio o ausente.
function rawField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/// Detecta la violacion de restriccion unica de Prisma (codigo P2002).
///
/// Se comprueba por la forma del error en lugar de con `instanceof` para no
/// depender de la clase importada, que puede cambiar de identidad segun como se
/// empaquete el cliente de Prisma.
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/// Crea una cuenta y deja la sesion iniciada.
///
/// No se comprueba de antemano si el correo existe con un `findUnique`: entre esa
/// consulta y el `create` cabe otra peticion con el mismo correo, y las dos
/// pasarian la comprobacion. Se intenta crear directamente y se reacciona a la
/// violacion de la restriccion unica, que es atomica.
export async function registerAction(
  _previousState: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    passwordConfirmation: formData.get("passwordConfirmation"),
  });

  if (!parsed.success) {
    return {
      errors: fieldErrors(parsed.error),
      values: {
        name: rawField(formData, "name"),
        email: rawField(formData, "email"),
      },
    };
  }

  const { name, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  let user: { id: string; role: string };

  try {
    user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        // El rol se fija aqui, nunca desde el formulario. Ver la cabecera.
        role: "OPERATOR",
      },
      select: { id: true, role: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        errors: { email: "Ya existe una cuenta con este correo." },
        values: { name, email },
      };
    }
    throw error;
  }

  const { token, expiresAt } = await createSessionToken({
    userId: user.id,
    role: user.role,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));

  // Fuera del try: `redirect` lanza una excepcion interna de Next.js para cortar
  // el render, y un catch la confundiria con un fallo real.
  redirect("/admin");
}

"use client";

// MedScan - Acciones destructivas del perfil
//
// Revocar el enlace y eliminar el perfil tienen consecuencias dificiles de
// revertir en el mundo fisico: una pulsera ya impresa deja de funcionar, o los
// datos desaparecen. Por eso ambas piden confirmacion explicita antes de
// ejecutarse, en lugar de actuar al primer clic.

import { useState } from "react";
import {
  deleteProfileAction,
  regenerateTokenAction,
  toggleProfileActiveAction,
} from "../actions";
import { Alert } from "@/components/ui";

export function DangerZone({
  profileId,
  internalCode,
  isActive,
  tokenRevokedAt,
}: {
  profileId: string;
  internalCode: string;
  isActive: boolean;
  tokenRevokedAt: string | null;
}) {
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <div className="space-y-5">
      {/* ------------------------------------------------------------------ */}
      {/* Habilitar / deshabilitar                                            */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-800">
            {isActive ? "Deshabilitar el enlace" : "Habilitar el enlace"}
          </p>
          <p className="mt-0.5 text-sm text-ink-600">
            {isActive
              ? "El QR dejara de mostrar información. Los datos se conservan intactos."
              : "El QR volvera a mostrar la información guardada."}
          </p>
        </div>
        <form action={toggleProfileActiveAction}>
          <input type="hidden" name="profileId" value={profileId} />
          <input type="hidden" name="nextState" value={isActive ? "false" : "true"} />
          <button
            type="submit"
            className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
          >
            {isActive ? "Deshabilitar" : "Habilitar"}
          </button>
        </form>
      </div>

      <hr className="border-ink-200" />

      {/* ------------------------------------------------------------------ */}
      {/* Revocar y regenerar el enlace                                       */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-800">Regenerar el enlace</p>
          <p className="mt-0.5 text-sm text-ink-600">
            Emite un identificador nuevo e invalida el actual de inmediato.
            Utilizalo si la pulsera se perdio o si el enlace se ha filtrado.
          </p>
          {tokenRevokedAt ? (
            <p className="mt-1 text-xs text-ink-500">
              Ultima regeneracion: {tokenRevokedAt}
            </p>
          ) : null}
        </div>

        {confirmingRevoke ? (
          <div className="shrink-0 space-y-2">
            <p className="max-w-xs text-xs font-medium text-amber-900">
              El código QR de la pulsera «{internalCode}» dejara de funcionar
              permanentemente. Habra que imprimir uno nuevo.
            </p>
            <div className="flex gap-2">
              <form action={regenerateTokenAction}>
                <input type="hidden" name="profileId" value={profileId} />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700"
                >
                  Si, regenerar
                </button>
              </form>
              <button
                type="button"
                onClick={() => setConfirmingRevoke(false)}
                className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingRevoke(true)}
            className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 transition hover:bg-amber-100"
          >
            Regenerar enlace
          </button>
        )}
      </div>

      <hr className="border-ink-200" />

      {/* ------------------------------------------------------------------ */}
      {/* Eliminar                                                            */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-800">Eliminar el perfil</p>
          <p className="mt-0.5 text-sm text-ink-600">
            Borra el perfil y toda su información médica de forma permanente.
            Esta accion no se puede deshacer.
          </p>
        </div>

        {confirmingDelete ? (
          <div className="shrink-0 space-y-2">
            <Alert tone="error" title="Esta accion es irreversible">
              Se eliminaran el perfil «{internalCode}» y todos sus datos asociados.
            </Alert>
            <div className="flex gap-2">
              <form action={deleteProfileAction}>
                <input type="hidden" name="profileId" value={profileId} />
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Si, eliminar definitivamente
                </button>
              </form>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="shrink-0 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-800 transition hover:bg-red-100"
          >
            Eliminar perfil
          </button>
        )}
      </div>
    </div>
  );
}

"use client";

import { useActionState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { crearSucursal } from "../acciones";

export function FormSucursal({ empresaId }: { empresaId: string }) {
  const guardar = useMemo(() => crearSucursal.bind(null, empresaId), [empresaId]);
  const [resultado, accion, pendiente] = useActionState(guardar, null);
  return (
    <form action={accion} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="space-y-1 text-sm">
        <span>Nombre de la sucursal</span>
        <Input name="nombre" maxLength={120} required />
      </label>
      <label className="space-y-1 text-sm">
        <span>Dirección</span>
        <Input name="direccion" maxLength={250} />
      </label>
      <Button type="submit" disabled={pendiente}>{pendiente ? "Guardando…" : "Registrar sucursal"}</Button>
      {resultado && <p role={resultado.ok ? "status" : "alert"} className={resultado.ok ? "text-sm sm:col-span-3" : "text-sm text-destructive sm:col-span-3"}>{resultado.mensaje}</p>}
    </form>
  );
}

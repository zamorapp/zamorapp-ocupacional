"use client";

import { useActionState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { crearProyecto } from "../acciones";

export function FormProyecto({ empresaId }: { empresaId: string }) {
  const guardar = useMemo(() => crearProyecto.bind(null, empresaId), [empresaId]);
  const [res, accion, pendiente] = useActionState(guardar, null);
  const campo = "space-y-1 text-sm";
  return (
    <form action={accion} className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <label className={campo}>Contrato<Input name="contrato" maxLength={40} required /></label>
      <label className={campo}>Nombre del proyecto<Input name="nombre" maxLength={500} required /></label>
      <label className={campo}>Inicio<Input name="desde" type="date" required /></label>
      <label className={campo}>Primer día fuera de vigencia<Input name="hasta" type="date" /></label>
      <Button type="submit" disabled={pendiente}>{pendiente ? "Guardando…" : "Abrir proyecto"}</Button>
      {res && <p className="text-sm" role={res.ok ? "status" : "alert"}>{res.mensaje}</p>}
    </form>
  );
}

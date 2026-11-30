"use client";

import { useActionState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { asignarAmbito } from "../../empresas/acciones";

type Opcion = { id: string; nombre: string };

export function FormAmbito({ empresaId, trabajadorId, proyectos, sedes, hoy }: {
  empresaId: string; trabajadorId: string; proyectos: Opcion[]; sedes: Opcion[]; hoy: string;
}) {
  const guardar = useMemo(() => asignarAmbito.bind(null, empresaId, trabajadorId), [empresaId, trabajadorId]);
  const [res, accion, pendiente] = useActionState(guardar, null);
  const clase = "h-10 w-full rounded-md border bg-background px-2";
  return (
    <form action={accion} className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-3">
      <p className="font-medium sm:col-span-3">Asignar proyecto y sucursal</p>
      <label className="space-y-1 text-sm">Proyecto<select name="proyecto" className={clase}>
        <option value="">Nómina general</option>
        {proyectos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </select></label>
      <label className="space-y-1 text-sm">Sucursal<select name="sede" className={clase}>
        <option value="">Sin sucursal</option>
        {sedes.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select></label>
      <label className="space-y-1 text-sm">Desde<Input type="date" name="desde" defaultValue={hoy} required /></label>
      <p className="text-sm text-muted-foreground sm:col-span-3">La nueva asignación cierra la anterior a partir de la fecha elegida.</p>
      <Button type="submit" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar asignación"}</Button>
      {res && <p className="text-sm sm:col-span-2" role={res.ok ? "status" : "alert"}>{res.mensaje}</p>}
    </form>
  );
}

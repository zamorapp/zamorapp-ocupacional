"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import type { SeleccionAmbito } from "@/lib/ambito-laboral";
import { opcionesAmbitoAltaPaciente, type AmbitoAltaPaciente } from "./acciones";

export type EmpresaConAmbitos = { id: string; nombre: string; proyectos?: boolean; sucursales?: boolean };
export const SIN_AMBITO: SeleccionAmbito = { proyecto: "", sede: "", desde: "" };

export function useOpcionesAmbito(empresa: EmpresaConAmbitos | undefined, habilitado: boolean) {
  const id = empresa?.id;
  const mostrar = Boolean(empresa?.proyectos || empresa?.sucursales);
  const [consulta, setConsulta] = useState<{ empresa: string; datos: AmbitoAltaPaciente | null } | null>(null);
  useEffect(() => {
    if (!habilitado || !mostrar || !id) return;
    let vigente = true;
    opcionesAmbitoAltaPaciente(id).then(
      datos => { if (vigente) setConsulta({ empresa: id, datos }); },
      () => { if (vigente) setConsulta({ empresa: id, datos: null }); },
    );
    return () => { vigente = false; };
  }, [habilitado, id, mostrar]);
  const actual = consulta?.empresa === id ? consulta : null;
  return { mostrar, cargando: mostrar && !actual, datos: actual?.datos ?? null };
}

const SELECT = "h-10 w-full min-w-0 rounded-md border bg-background px-2 text-sm";

export function CamposAmbito({ empresa, opciones, valor, cambiar, lote = false, disabled = false }: {
  empresa: EmpresaConAmbitos | undefined;
  opciones: ReturnType<typeof useOpcionesAmbito>;
  valor: SeleccionAmbito;
  cambiar: (v: SeleccionAmbito) => void;
  lote?: boolean;
  disabled?: boolean;
}) {
  if (!opciones.mostrar) return null;
  const { datos } = opciones;
  return <fieldset disabled={disabled} className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:col-span-2 sm:grid-cols-2">
    <legend className="px-1 text-sm font-medium">{lote ? "Ubicación laboral del grupo" : "Ubicación laboral"}</legend>
    {opciones.cargando ? <p role="status" className="text-sm sm:col-span-2">Cargando sucursales y proyectos…</p> :
      !datos ? <p role="alert" className="text-sm text-destructive sm:col-span-2">No se pudo cargar la ubicación laboral. Vuelve a abrir esta pantalla para reintentar.</p> : <>
        {empresa?.sucursales ? <label className="grid min-w-0 gap-1 text-sm">Sede o sucursal
          <select name="alta_sede" value={valor.sede} onChange={e => cambiar({ ...valor, sede: e.target.value, desde: valor.desde || datos.hoy })} className={SELECT}>
            <option value="">Sede principal</option>
            {datos.sedes.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label> : <p className="self-center text-sm text-muted-foreground">Sede principal</p>}
        {empresa?.proyectos && <label className="grid min-w-0 gap-1 text-sm">Proyecto por contrato
          <select name="alta_proyecto" value={valor.proyecto} onChange={e => cambiar({ ...valor, proyecto: e.target.value, desde: valor.desde || datos.hoy })} className={SELECT}>
            <option value="">Nómina general</option>
            {datos.proyectos.map(p => <option key={p.id} value={p.id}>Contrato {p.contrato} · {p.nombre}</option>)}
          </select>
        </label>}
        {(valor.proyecto || valor.sede) && <label className="grid gap-1 text-sm">Desde
          <Input type="date" name="alta_desde" value={valor.desde} onChange={e => cambiar({ ...valor, desde: e.target.value })} required />
        </label>}
      </>}
  </fieldset>;
}

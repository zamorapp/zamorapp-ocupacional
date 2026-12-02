"use client";

import { useState, type ReactNode } from "react";
import type { Interconsulta, Medicamento } from "@/lib/consultas-tipos";
import { ETIQUETA_APTITUD, type Aptitud } from "@/lib/pacientes";
import { CAMPOS_RECIPE } from "@/lib/recipe";
import type { MotivoColaborador } from "@/lib/colaboracion";

export type BorradorDocumentos = { motivo_id?: string; tratamiento?: Medicamento[]; referencia?: Interconsulta; aptitud?: Aptitud; limitaciones?: string[] };
const campo = "w-full rounded-lg border bg-background p-2.5";
const vacio: Medicamento = { medicina: "", concentracion: "", presentacion: "", via: "", dosis: "", frecuencia: "", duracion: "", observacion: "" };
const campos = [["medicina", "Medicamento"], ...CAMPOS_RECIPE, ["observacion", "Observación"]] as const;

export function CamposDocumentos({ motivos, modulos, borrador, children }: {
  motivos: MotivoColaborador[]; modulos: string[]; borrador?: BorradorDocumentos; children: ReactNode;
}) {
  const [motivo, cambiarMotivo] = useState(borrador?.motivo_id ?? "");
  const [filas, cambiarFilas] = useState((borrador?.tratamiento?.length ? borrador.tratamiento : [vacio]).map((m, id) => ({ id, m })));
  const ocupacional = motivos.some((opcion) => opcion.id === motivo && opcion.grupo === "preventivo");
  return (
    <>
      <label className="block space-y-1"><span>Tipo de atención</span>
        <select className={campo} name="tipo_atencion" value={motivo} onChange={(e) => cambiarMotivo(e.target.value)} required>
          <option value="" disabled>Selecciona una opción</option>
          {motivos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </label>
      {children}
      {ocupacional && modulos.includes("aptitud") && (
        <details className="space-y-3 rounded-lg border p-3" open={Boolean(borrador?.aptitud)}>
          <summary className="font-medium">Constancia de aptitud</summary>
          <label className="block space-y-1"><span>Clasificación ocupacional</span>
            <select name="aptitud" className={campo} defaultValue={borrador?.aptitud ?? ""}>
              <option value="">Sin constancia de aptitud</option>
              {Object.entries(ETIQUETA_APTITUD).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
            </select>
          </label>
          <label className="block space-y-1"><span>Limitaciones o restricciones</span><textarea name="limitaciones" className={campo} defaultValue={borrador?.limitaciones?.join("\n")} rows={2} maxLength={6000} /></label>
        </details>
      )}
      {modulos.includes("recipe") && (
        <details className="space-y-3 rounded-lg border p-3" open={Boolean(borrador?.tratamiento?.length)}>
          <summary className="font-medium">Tratamiento y récipe</summary>
          <input type="hidden" name="trata" value="1" />
          {filas.map(({ id, m }, i) => (
            <fieldset key={id} className="grid grid-cols-1 gap-2 rounded-lg border p-2 sm:grid-cols-2">
              <legend className="px-1 text-sm font-medium">Medicamento {i + 1}</legend>
              {campos.map(([nombre, etiqueta]) => <label key={nombre} className="block text-sm"><span>{etiqueta}</span><input name={nombre} className={campo} defaultValue={m[nombre] ?? ""} maxLength={400} /></label>)}
              <button type="button" className="justify-self-start text-sm underline" onClick={() => cambiarFilas(filas.filter((f) => f.id !== id))}>Quitar medicamento</button>
            </fieldset>
          ))}
          <button type="button" className="rounded-lg border px-2 py-1 text-sm" disabled={filas.length >= 20} onClick={() => cambiarFilas([...filas, { id: Math.max(-1, ...filas.map((f) => f.id)) + 1, m: vacio }])}>Añadir medicamento</button>
        </details>
      )}
      {modulos.includes("referencia") && (
        <details className="space-y-3 rounded-lg border p-3" open={Boolean(borrador?.referencia)}>
          <summary className="font-medium">Referencia médica</summary>
          <label className="block space-y-1"><span>Especialidad</span><input className={campo} name="especialidad" defaultValue={borrador?.referencia?.especialidad ?? ""} maxLength={250} /></label>
          <label className="block space-y-1"><span>Motivo de la referencia</span><textarea className={campo} name="referencia" defaultValue={borrador?.referencia?.motivo ?? ""} maxLength={3000} rows={2} /></label>
        </details>
      )}
    </>
  );
}

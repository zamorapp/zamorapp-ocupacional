"use client";

import { useState } from "react";
import { PrevencionSugerida } from "@/app/(app)/atencion/[id]/prevencion-sugerida";
import { TextosFrecuentes } from "@/app/(app)/atencion/[id]/textos-frecuentes";

// Solo se monta bajo la barrera del banco sintético de impresión.
export function ProbarPrevencion() {
  const [dx, cambiar] = useState("Hernia umbilical");
  const [codigo, motivo] = useState("PRE");
  const [laboral, empresa] = useState(true);
  const [edad, edadDePrueba] = useState("39");
  const [varios, combinar] = useState(false);
  const [seleccion, seleccionar] = useState({ empresa: "", trabajador: "Indicación ficticia.", temas: [] as string[] });
  const diagnosticos = [{ descripcion: dx }, ...(varios ? [{ descripcion: "Hipertensión arterial", cie10: "I10" }] : [])];
  return <main className="mx-auto max-w-4xl space-y-3 bg-background p-3 text-foreground">
    <div className="flex flex-wrap gap-3 text-sm">
      <input className="min-w-0 flex-auto rounded border p-2" id="dx" aria-label="Diagnóstico de prueba" value={dx} onChange={e => cambiar(e.target.value)} />
      <select aria-label="Motivo de prueba" id="evaluacion" value={codigo} onChange={e => motivo(e.target.value)}>
        <option value="PRE">Preempleo</option><option value="POSV">Postvacacional</option><option value="RVO">Revaloración</option>
      </select>
      <label>Edad <input id="edad" type="number" className="w-16 rounded border p-2" value={edad}
        onChange={e => edadDePrueba(e.target.value)} /></label>
      <label><input id="laboral" type="checkbox" checked={laboral} onChange={e => empresa(e.target.checked)} /> Laboral</label>
      <label><input id="varios" type="checkbox" checked={varios} onChange={e => combinar(e.target.checked)} /> Múltiple</label>
    </div>
    <PrevencionSugerida diagnosticos={diagnosticos} motivo={{ codigo, nombre: codigo === "PRE" ? "Preempleo" : codigo === "POSV" ? "Postvacacional" : "Revaloración" }}
      laboral={laboral} edad={edad ? Number(edad) : undefined} seleccion={seleccion} cambiar={seleccionar} ocupado={false} />
    <output id="resultado" hidden>{JSON.stringify(seleccion)}</output>
    <TextosFrecuentes etiqueta="Recomendaciones para el trabajador"
      items={[{ id: "uno", nombre: "Frase de ingreso", grupo: "PRE", texto: "Inicio ficticio", codigo: null, orden: 1, activo: true },
        { id: "dos", nombre: "Frase de retorno", grupo: "POSV", texto: "Regreso ficticio", codigo: null, orden: 2, activo: true }]}
      valor={seleccion.trabajador} categorias motivoCodigo={codigo} motivoNombre={null}
      onChange={trabajador => seleccionar({ ...seleccion, trabajador })} />
  </main>;
}

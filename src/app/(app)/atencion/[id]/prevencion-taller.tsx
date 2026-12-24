"use client";

import { useState } from "react";
import { HardHat } from "lucide-react";
import { TALLER } from "@/lib/bienestar-taller";
import { buscarBienestar } from "@/lib/buscar-bienestar";
import { alternarTema, cambiarFrases, estaIncluida, MAX_FICHAS, type SeleccionPreventiva } from "@/lib/recomendaciones-diagnostico";

type Props = {
  seleccion: SeleccionPreventiva;
  cambiar: (valor: SeleccionPreventiva) => void;
  ocupado: boolean;
};

export function PrevencionTaller({ seleccion, cambiar, ocupado }: Props) {
  const [consulta, buscar] = useState("");
  const [clave, elegir] = useState(TALLER[0].ficha.clave);
  const claves = new Set(buscarBienestar(consulta).flatMap(a => a.claves));
  const opciones = TALLER.filter(t => claves.has(t.ficha.clave));
  const tarea = opciones.find(t => t.ficha.clave === clave) ?? opciones[0];
  const incluida = tarea && seleccion.temas.includes(tarea.ficha.clave);
  const limite = seleccion.temas.length >= MAX_FICHAS && !incluida;
  return <details className="min-w-0 rounded-lg border border-primary/30 bg-primary/5 px-3">
    <summary className="cursor-pointer py-3 text-sm font-semibold text-primary">
      <HardHat className="mx-1 inline size-5" aria-hidden /> Prevención en taller por tarea
    </summary>
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 pb-3 text-sm">
      <p>Confirme qué tarea realiza y qué ocurre a su alrededor. Puede elegir varias fichas. La selección no determina el origen de la lesión ni envía documentos.</p>
      <input type="search" aria-label="Buscar riesgos del taller" placeholder="Buscar por tarea, equipo o riesgo"
        className="min-h-11 w-full rounded-md border bg-background px-3" value={consulta} onChange={e => buscar(e.target.value)} />
      <div className="flex flex-wrap gap-1.5">
        {opciones.map(({ ficha }) => <button key={ficha.clave} type="button" aria-pressed={ficha === tarea.ficha}
          className="min-h-10 rounded-md border bg-background px-2 text-left text-xs font-semibold aria-pressed:border-primary aria-pressed:text-primary"
          onClick={() => elegir(ficha.clave)}>{ficha.boton}</button>)}
      </div>
      {!tarea ? <p role="status">Sin coincidencias. Pruebe con el nombre del equipo.</p> : <>
        <h4 className="font-semibold">{tarea.ficha.titulo}</h4>
        <div className="grid grid-cols-1 min-w-0 gap-2 md:grid-cols-2">
          {(["trabajador", "empresa"] as const).map(destino => {
            const frase = { destino, texto: tarea[destino] };
            const activa = estaIncluida(seleccion, frase);
            return <label key={destino} className="flex cursor-pointer items-start gap-2 rounded-lg border bg-background p-3">
              <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={activa}
                onChange={e => cambiar(cambiarFrases(seleccion, [frase], e.target.checked))} />
              <span><strong className="mb-1 block">{destino === "empresa" ? "Medida para la empresa" : "Recomendación para el trabajador"}</strong>{frase.texto}</span>
            </label>;
          })}
        </div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={incluida} disabled={limite}
            onChange={() => cambiar({ ...seleccion, temas: alternarTema(seleccion.temas, tarea.ficha.clave) })} />
          Incluir ficha de bienestar · {tarea.ficha.boton}
        </label>
        <p className="text-xs text-muted-foreground">{limite ? "Quite otra ficha para añadir esta." : "Revise e imprima las fichas en «Bienestar para el trabajador» antes de salir de la consulta."}</p>
      </>}
    </fieldset>
  </details>;
}

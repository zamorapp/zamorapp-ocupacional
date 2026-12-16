"use client";

import { useState } from "react";
import { Activity, ChevronDown, FileText } from "lucide-react";
import { SelectorBienestar } from "@/app/imprimir/selector-bienestar";
import { abrirEnVentana } from "@/lib/escritorio";
import { temaEvaluacion } from "@/lib/recomendaciones-evaluacion";
import { MAX_FICHAS } from "@/lib/recomendaciones-diagnostico";

type Props = {
  id: string;
  motivo?: { codigo: string | null; nombre: string };
  temas: string[];
  cambiar: (t: string[]) => void;
  antes?: () => Promise<boolean>;
  ocupado: boolean;
};

export function BienestarTrabajador({ id, motivo, temas, cambiar, antes, ocupado }: Props) {
  const [abierto, setAbierto] = useState(false);
  const evaluacion = temaEvaluacion(motivo ?? {});
  const abrir = () => {
    if (!temas.length || ocupado) return;
    const url = `/imprimir/bienestar/${id}?` + new URLSearchParams({ tema: temas.join(",") });
    void abrirEnVentana(antes ? async () => (await antes() ? url : null) : url);
  };
  return (
    <div className="min-w-0 rounded-lg border border-primary/25 bg-primary/5 px-3">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className="flex w-full items-center gap-2 py-3 text-left text-sm font-semibold text-primary">
        <Activity className="size-4 shrink-0" />
        Bienestar para el trabajador{temas.length > 0 ? ` · ${temas.length}` : ""}
        <ChevronDown className={`ml-auto size-4 shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && <div className="space-y-3 pb-3">
        <p className="text-xs text-muted-foreground">Prepara una hoja aparte para el trabajador. Puedes elegir las fichas según el puesto y los hallazgos de la consulta.</p>
        <SelectorBienestar key={evaluacion} evaluacion={evaluacion} temas={temas} cambiar={cambiar} limite={MAX_FICHAS} desactivado={ocupado} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={abrir} disabled={!temas.length || ocupado}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
            <FileText className="size-4" /> Vista previa de bienestar
          </button>
          {antes && <span className="text-xs text-muted-foreground">Se guardará la consulta antes de abrir la hoja.</span>}
        </div>
      </div>}
    </div>
  );
}

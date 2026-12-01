"use client";

import { useState, useTransition } from "react";
import { FilePlus2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { registrarEvaluacionExterna } from "./evaluacion-externa-accion";

type Opcion = { id: string; nombre: string };

export function EvaluacionExterna({ trabajadorId, documentos, proyectos, hoy, puedeFacturar }: {
  trabajadorId: string; documentos: Opcion[]; proyectos: Opcion[]; hoy: string; puedeFacturar: boolean;
}) {
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();
  const select = "h-10 w-full min-w-0 rounded-md border bg-background px-2 text-sm";
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline"><FilePlus2 /> Registrar evaluación externa</Button>
    </DialogTrigger>
    <DialogContent className="max-h-[85dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Registrar evaluación externa</DialogTitle>
        <DialogDescription>Usa el informe del profesional que realizó la atención. Se guardará como borrador de la ficha.</DialogDescription>
      </DialogHeader>
      {documentos.length ? <form className="grid gap-3" onSubmit={e => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        setError("");
        iniciar(async () => {
          const resultado = await registrarEvaluacionExterna(trabajadorId, datos);
          if (resultado) setError(resultado.mensaje);
        });
      }}>
        <label className="grid gap-1 text-sm">Informe PDF de Estudios
          <select name="adjunto" required className={select} defaultValue=""><option value="" disabled>Elige el informe</option>
            {documentos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Fecha de evaluación
            <Input name="fecha" type="date" required min="2000-01-01" max={hoy} />
          </label>
          <label className="grid gap-1 text-sm">Profesional que evaluó
            <Input name="profesional" required maxLength={160} />
          </label>
        </div>
        {proyectos.length > 0 && <label className="grid gap-1 text-sm">Contrato
          <select name="proyecto" className={select} defaultValue="">
            <option value="">Sin contrato</option>
            {proyectos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>}
        <label className="grid gap-1 text-sm">Hallazgos del informe
          <textarea name="hallazgos" required maxLength={6000} rows={3} className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm" />
        </label>
        {puedeFacturar && <label className="grid gap-1 text-sm">Importe por cobrar en USD (opcional)
          <Input name="importe" type="number" min="0.01" step="0.01" max="99999999" />
        </label>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={guardando} className="justify-self-end">
          {guardando && <Loader2 className="animate-spin" />} Guardar borrador
        </Button>
      </form> : <p className="text-sm">Digitaliza primero el PDF del informe en la pestaña Estudios de esta ficha.</p>}
    </DialogContent>
  </Dialog>;
}
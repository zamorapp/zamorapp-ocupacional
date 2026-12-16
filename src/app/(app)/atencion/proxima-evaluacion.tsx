"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, CalendarClock, Loader2, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { AlertaClinica } from "@/lib/alertas-tipos";
import { mensajeGuardadoLocal, refrescarEstado } from "@/lib/escritorio-estado";
import { diasHastaEvaluacion, fechaConDia, fechaDeEvaluacion, TOPE_EVALUACION } from "@/lib/proxima-evaluacion";
import { guardarProximaEvaluacion, prepararProximaEvaluacion, type DatosProgramacion } from "./proxima-evaluacion-acciones";

// Desde la cola, el listado o la ficha se consulta el catálogo y la fecha solo al abrir el diálogo.
export function MenuProximaEvaluacion({ consultaId, paciente }: { consultaId: string; paciente: string }) {
  const [abierto, setAbierto] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const router = useRouter();
  return (
    <div className="relative inline-flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="max-sm:size-11" aria-label={"Más acciones de " + paciente}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setAbierto(true)}><CalendarClock /> Próxima evaluación</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {guardada && <span role="status" className="text-primary" title={mensajeGuardadoLocal("Alerta guardada")}><BellRing className="size-4" /><span className="sr-only">{mensajeGuardadoLocal("Alerta guardada")}</span></span>}
      {abierto && <ProgramarEvaluacion consultaId={consultaId} paciente={paciente} onCerrar={() => setAbierto(false)}
        onGuardada={() => { setGuardada(true); router.refresh(); }} />}
    </div>
  );
}

type Props = {
  consultaId: string;
  paciente?: string;
  onCerrar: () => void;
  onGuardada: (a: AlertaClinica) => void;
  descarte?: { descartar: () => Promise<void>; guardando: boolean; error: string };
};

export function ProgramarEvaluacion({ consultaId, paciente, onCerrar, onGuardada, descarte }: Props) {
  const [datos, setDatos] = useState<DatosProgramacion | null>(null);
  const [motivoId, setMotivo] = useState("");
  const [dias, setDias] = useState("");
  const [fecha, setFecha] = useState("");
  const [guardandoPlan, setGuardando] = useState(false);
  const guardando = guardandoPlan || descarte?.guardando;
  const [error, setError] = useState("");
  const valido = datos && diasHastaEvaluacion(datos.base, fecha) !== null;
  const editando = Boolean(datos?.fecha);

  useEffect(() => {
    let activo = true;
    prepararProximaEvaluacion(consultaId).then((r) => {
      if (!activo) return;
      if (!r.ok) return setError(r.mensaje);
      setDatos(r.datos);
      setMotivo(r.datos.motivoId);
      const inicial = r.datos.fecha || r.datos.propuesta || "";
      setFecha(inicial);
      setDias(String(diasHastaEvaluacion(r.datos.base, inicial) ?? ""));
    }).catch(() => { if (activo) setError("No se pudo cargar la consulta. Vuelve a intentarlo."); });
    return () => { activo = false; };
  }, [consultaId]);

  async function guardar() {
    if (!datos || !motivoId || !valido || guardando) return;
    setGuardando(true);
    setError("");
    try {
      const r = await guardarProximaEvaluacion(consultaId, { base: datos.base, version: datos.version, motivoId, fecha });
      if (!r.ok) return setError(r.mensaje);
      void refrescarEstado();
      onGuardada(r.alerta);
      onCerrar();
    } catch {
      setError("No se pudo confirmar el guardado. Vuelve a abrir la alerta para comprobarla.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => { if (!v && !guardando) onCerrar(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2"><CalendarClock className="size-5 text-primary" /> Próxima evaluación</DialogTitle>
          <DialogDescription>{paciente && <span className="block font-medium text-foreground">{paciente}</span>}
            {datos && <>Consulta del {fechaConDia(datos.base)}</>}
          </DialogDescription>
        </DialogHeader>
        {!datos && !error && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Consultando la alerta…</p>}
        {datos && (
          <div className="min-w-0 space-y-4 text-sm">
            {datos.propuesta && <p className="rounded-lg bg-primary/10 p-2 text-sm">La empresa propuso el {fechaConDia(datos.propuesta)}. Puedes ajustar el plazo antes de guardar la alerta.</p>}
            <label className="block space-y-1">
              <span className="font-medium">Tipo de evaluación</span>
              <select className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground sm:text-sm"
                value={motivoId} onChange={(e) => setMotivo(e.target.value)} disabled={guardando}>
                <option value="">Selecciona el tipo</option>
                {datos.tipos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </label>
            {!datos.tipos.length && <p role="alert" className="text-destructive">No hay motivos de consulta activos en el catálogo.</p>}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
              <label className="block min-w-0 space-y-1">
                <span className="font-medium">N.º de días</span>
                <Input type="number" inputMode="numeric" min={1} max={diasHastaEvaluacion(datos.base, TOPE_EVALUACION) ?? 0} step={1}
                  placeholder="Ej. 3" value={dias} disabled={guardando} className="h-11"
                  onChange={(e) => { setDias(e.target.value); setFecha(fechaDeEvaluacion(datos.base, e.target.value)); }} />
              </label>
              <label className="block min-w-0 space-y-1">
                <span className="font-medium">O fecha exacta</span>
                <Input type="date" min={fechaDeEvaluacion(datos.base, "1")} max={TOPE_EVALUACION} value={fecha} disabled={guardando}
                  className="h-11 w-full min-w-0" onChange={(e) => { setFecha(e.target.value); setDias(String(diasHastaEvaluacion(datos.base, e.target.value) ?? "")); }} />
              </label>
            </div>
            <div aria-live="polite" className="rounded-lg bg-muted p-3">
              {valido ? <p className="font-medium text-primary">{fechaConDia(fecha)}</p> : (fecha || dias)
                ? <p className="text-destructive">Indica días completos o una fecha posterior a la consulta, hasta el 31/12/2099.</p>
                : <p>Los días se cuentan desde la consulta, incluidos sábados y domingos.</p>}
            </div>
            <p className="text-xs text-muted-foreground">El informe médico mostrará el tipo y la fecha. {editando ? "Se actualizará la misma alerta." : "Se guardará una alerta para el equipo clínico."} Si los avisos están activos, la campana avisará desde tres días antes. La cita se reserva aparte.</p>
          </div>
        )}
        {(error || descarte?.error) && <p role="alert" className="text-sm text-destructive">{error || descarte?.error}</p>}
        <DialogFooter>
          {descarte && editando && <Button type="button" variant="ghost" className="mr-auto text-destructive" disabled={guardando} onClick={descarte.descartar}>Descartar alerta</Button>}
          <DialogClose asChild><Button type="button" variant="ghost" disabled={guardando}>Cancelar</Button></DialogClose>
          <Button type="button" disabled={guardando || !motivoId || !valido} onClick={guardar}>
            {guardando ? <Loader2 className="animate-spin" /> : <BellRing />} {editando ? "Actualizar alerta" : "Guardar alerta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

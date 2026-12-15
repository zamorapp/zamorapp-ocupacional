"use client";

import { useId, useState, useTransition } from "react";
import { CalendarClock, Copy, Loader2, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ahora } from "@/lib/fecha";
import { horarioConfirmacion } from "@/lib/horario-confirmacion";
import { prepararConfirmacion, type Preparacion } from "./confirmacion-acciones";

type Props = { citaId: string; vinculo: string; fecha: string; hora: string | null };

export function ConfirmacionAgente(props: Props) {
  const grupo = useId();
  const [preparando, iniciar] = useTransition();
  const [datos, actualizar] = useState<Preparacion | null>(null);
  const [posicion, elegir] = useState<number | null>(null);
  const [estado, informar] = useState("");
  const [horaRevision, revisar] = useState(0);
  const [ocupado, ocupar] = useState(false);
  const [manual, mostrar] = useState(false);
  const [comparte, compartir] = useState(false);
  const [entregado, cerrarPedido] = useState(false);
  const revisarCita = () => iniciar(async () => {
    informar("");
    mostrar(false);
    cerrarPedido(false);
    compartir(typeof navigator.share === "function");
    const plan = horarioConfirmacion(props.fecha, props.hora, ahora());
    if ("error" in plan) return actualizar({ error: plan.error });
    try {
      const r = await prepararConfirmacion(props);
      revisar(ahora());
      elegir("contactos" in r && r.contactos.length === 1 ? r.contactos[0].posicion : null);
      actualizar(r);
    } catch {
      actualizar({ error: "No se pudo revisar la agenda. Comprueba la conexión y vuelve a intentarlo." });
    }
  });
  if (!datos) return (
    <div className="min-w-0 basis-full">
      <Button size="sm" variant="ghost" type="button" disabled={preparando} onClick={revisarCita}
        className="h-auto min-h-9 max-w-full justify-start px-1.5 py-2 text-left whitespace-normal text-primary max-sm:min-h-11">
        {preparando ? <Loader2 className="animate-spin" /> : <CalendarClock />}
        {preparando ? "Revisando cita…" : "Confirmar con agente"}
      </Button>
    </div>
  );

  const destino = "contactos" in datos && datos.contactos.find(c => c.posicion === posicion);
  async function entregar(accion: "copiar" | "compartir") {
    if (!destino || ocupado || entregado) return;
    const plan = horarioConfirmacion(props.fecha, props.hora, ahora());
    if ("error" in plan || ahora() - horaRevision > 120_000 || ahora() < horaRevision) {
      actualizar({ error: "Vuelve a abrir esta opción para actualizar la cita y el horario." });
      return;
    }
    ocupar(true);
    informar("");
    try {
      if (accion === "compartir") {
        await navigator.share({ text: destino.orden });
        informar("Revisa la solicitud en el agente elegido. Falta comprobar la programación en WhatsApp.");
      } else {
        await navigator.clipboard.writeText(destino.orden);
        informar("Solicitud copiada. Pégala en tu agente de confianza y envíala. Falta comprobar la programación en WhatsApp.");
      }
      cerrarPedido(true);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") informar("Se canceló la selección. No se programó el mensaje.");
      else {
        informar("Selecciona el texto para pasarlo a tu agente de confianza.");
        mostrar(true);
      }
    } finally {
      ocupar(false);
    }
  }
  return (
    <section aria-label="Confirmación con agente" className="min-w-0 basis-full space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3 text-left text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold">Confirmación por WhatsApp</p>
          {"error" in datos ? <p role="alert">{datos.error}</p> : (
            <>
              <p className="text-xs text-muted-foreground">Envío previsto · Hora de Venezuela</p>
              <p className="font-medium text-primary">{datos.rotulo}</p>
            </>
          )}
        </div>
        <Button type="button" variant="ghost" size="icon" className="-my-1.5 -mr-1.5 shrink-0" disabled={ocupado} aria-label="Cerrar solicitud" onClick={() => actualizar(null)}><X /></Button>
      </div>
      {"contactos" in datos && !entregado && (
        <>
          {datos.contactos.length === 1 ? <p>Teléfono terminado en {datos.contactos[0].final}</p> : (
            <fieldset disabled={ocupado} className="min-w-0">
              <legend className="text-xs font-medium">Elige el número del trabajador</legend>
              {datos.contactos.map(c => (
                <label key={c.posicion} className="flex min-h-11 cursor-pointer items-center gap-2 border-b">
                  <input type="radio" className="size-4 accent-primary" name={grupo} checked={posicion === c.posicion}
                    onChange={() => { elegir(c.posicion); mostrar(false); informar(""); }} />
                  Teléfono {c.posicion} · •••• {c.final}
                </label>
              ))}
            </fieldset>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">Comparte la fecha, la hora y los códigos con tu agente de confianza. Pídele comprobar el envío en «Programados» de WhatsApp.</p>
          <div className="flex flex-wrap gap-2">
            {comparte && <Button type="button" size="sm" disabled={!destino || ocupado} onClick={() => entregar("compartir")} className="h-auto min-h-11 max-w-full whitespace-normal"><Share2 /> Compartir con agente</Button>}
            <Button type="button" variant={comparte ? "outline" : "default"} size="sm" disabled={!destino || ocupado} onClick={() => entregar("copiar")} className="h-auto min-h-11 max-w-full whitespace-normal"><Copy /> Copiar solicitud</Button>
          </div>
          {manual && destino && <textarea readOnly aria-label="Solicitud para el agente" className="w-full rounded border bg-background p-2 text-xs" rows={5} value={destino.orden} onFocus={e => e.currentTarget.select()} />}
        </>
      )}
      <div role="status" className="text-sm leading-relaxed empty:hidden">{estado}</div>
    </section>
  );
}

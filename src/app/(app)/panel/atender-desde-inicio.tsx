"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { atenderCitaEnEspera } from "../atencion/acciones";

export function AtenderDesdeInicio({ cita, trabajador, motivo }: { cita: string; trabajador: string; motivo: string | null }) {
  const [ocupado, iniciar] = useTransition();
  const [error, mostrar] = useState("");
  const router = useRouter();
  return <>
    <button className="za-accion" type="button" disabled={ocupado} onClick={() => iniciar(async () => {
      mostrar("");
      try {
        // La misma acción de la cola comprueba el rol y toma solo esa cita si sigue en espera.
        const r = await atenderCitaEnEspera(cita, trabajador, motivo ?? undefined);
        if (r && !r.ok) { mostrar(r.mensaje); router.refresh(); }
      } catch {
        mostrar("Revisa la cola de atención antes de volver a intentarlo.");
        router.refresh();
      }
    })}>{ocupado ? "Abriendo…" : "Iniciar consulta"} <ArrowRight /></button>
    {error && <p className="col-span-full text-sm" role="alert">{error}</p>}
  </>;
}

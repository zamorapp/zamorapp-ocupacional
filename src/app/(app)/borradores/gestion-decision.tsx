"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { decidirGestion } from "./acciones";

export function DecisionGestion({id, pendiente}: {id: string; pendiente: boolean}) {
  const [ocupado,iniciar] = useTransition();
  const [mensaje,mostrar] = useState("");
  const router = useRouter();
  const decidir = (decision: "aprobada" | "descartada" | "completada") => iniciar(async () => {
    try {
      const respuesta = await decidirGestion(id,decision);
      mostrar(respuesta.mensaje);
      if (respuesta.ok) router.refresh();
    } catch { mostrar("No se confirmó la decisión. Actualiza la bandeja antes de reintentar."); }
  });
  return <div className="flex flex-wrap items-center gap-2">
    {pendiente ? <><Button disabled={ocupado} onClick={()=>decidir("aprobada")}>Aprobar propuesta</Button>
      <Button variant="outline" disabled={ocupado} onClick={()=>decidir("descartada")}>Descartar</Button></> :
      <Button variant="outline" disabled={ocupado} onClick={()=>decidir("completada")}>Ya realicé la gestión</Button>}
    <span role="status" className="text-sm">{mensaje}</span>
  </div>;
}

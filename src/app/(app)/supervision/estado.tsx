"use client";

import { useEffect, useState } from "react";
import { useEstadoEscritorio, sincronizarAhora } from "@/lib/escritorio-estado";
import { ESCRITORIO } from "@/lib/escritorio-actualizar";
import { Button } from "@/components/ui/button";

export function EstadoCanales() {
  const e = useEstadoEscritorio();
  const [conexion, cambiar] = useState("Comprobando…");
  const [nota, mostrar] = useState("");
  const [ocupado, esperar] = useState(false);
  useEffect(()=>{
    let vivo=true;
    const revisar=async()=>{
      let texto="Sin conexión";
      if (navigator.onLine) {
        try {
          const r=await fetch("/api/hora",{cache:"no-store",signal:AbortSignal.timeout(6000)});
          texto=r.ok?"Responde":"Sin confirmar";
        } catch {texto="Sin respuesta";}
      }
      if (vivo) cambiar(texto);
    };
    void revisar();
    const timer=setInterval(()=>{if(document.visibilityState==="visible") void revisar();},30000);
    window.addEventListener("online",revisar);window.addEventListener("offline",revisar);
    return ()=>{vivo=false;clearInterval(timer);window.removeEventListener("online",revisar);window.removeEventListener("offline",revisar);};
  },[]);
  const datos=[
    ["Servidor de esta sesión",conexion],
    ["Nube de Escritorio", !ESCRITORIO?"Ver en la PC":!e.conocido?"Comprobando…":e.errorSincronia?"Revisar":e.enLinea?"Conectada":"Sin conexión"],
    ["Cambios por subir",ESCRITORIO && e.conocido?String(e.pendientes):"—"],
    ["Conflictos y rechazos",ESCRITORIO && e.conocido?String(e.conflictos+e.rechazados+e.apartadas):"—"],
  ];
  return <section className="space-y-3">
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{datos.map(([k,v])=><div key={k} className="rounded-xl border bg-card p-4"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-2 text-xl font-semibold">{v}</dd></div>)}</dl>
    <p className="text-sm text-muted-foreground">La cola del celular se consulta en el propio teléfono, en Móvil → Sincronización. Estos indicadores corresponden al dispositivo abierto.</p>
    {ESCRITORIO && <>
      <p className="text-sm">Última sincronización · {e.ultimaSincronia?new Date(e.ultimaSincronia).toLocaleString("es-VE",{timeZone:"America/Caracas"}):"Sin confirmar"}</p>
      <Button disabled={ocupado} onClick={async()=>{esperar(true);try{mostrar(await sincronizarAhora());}finally{esperar(false);}}}>{ocupado?"Sincronizando…":"Sincronizar ahora"}</Button>
      <p role="status" className="text-sm">{nota || e.motivo}</p>
    </>}
  </section>;
}

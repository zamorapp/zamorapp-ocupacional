"use client";

import { useState, useTransition } from "react";
import { MessageCircle, Link2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { enlaceWhatsApp } from "@/lib/mensajes";
import { celularOrden, horarioOrden, mensajeOrden } from "@/lib/orden-individual";
import { prepararOrden } from "@/app/(app)/portal/orden-individual";

function telefonoRRHH(contactos: { telefono: string }[] | null) {
  return contactos?.length === 1 ? contactos[0].telefono : "";
}

export function CompartirOrden({ cita, servicio = false, telefono, nombre }: {
  cita: string; servicio?: boolean; telefono?: string; nombre?: string;
}) {
  const [abierto, abrir] = useState(false);
  const [orden, guardar] = useState<Awaited<ReturnType<typeof prepararOrden>>>(null);
  const [ocupado, iniciar] = useTransition();
  const [rrhh, cambiar] = useState(false);
  const [celular, escribir] = useState("");
  const [aviso, avisar] = useState("");
  function preparar() {
    abrir(true);
    avisar("");
    guardar(null);
    iniciar(async () => {
      const o = await prepararOrden(cita, servicio).catch(() => null);
      if (!o) return avisar("No se pudo abrir la orden. Revise la conexión y compruebe que la cita siga vigente y tenga orden.");
      guardar(o);
      const numero = telefono || o.telefono || "";
      const reenviar = servicio && !celularOrden(numero);
      cambiar(reenviar);
      escribir(reenviar ? telefonoRRHH(o.contactos) : numero);
    });
  }
  const mensaje = orden ? mensajeOrden(orden, orden.enlace, rrhh ? orden.nombre : undefined) : "";
  const horario = orden && horarioOrden(orden);
  const valido = celularOrden(celular);
  return <>
    <Button type="button" size="sm" variant="outline" disabled={ocupado} onClick={preparar} className="max-sm:min-h-11">
      {servicio ? <Link2 /> : <MessageCircle />} {servicio ? "Enviar enlace" : "WhatsApp"}{nombre && <span className="max-w-44 truncate"> · {nombre}</span>}
    </Button>
    <Dialog hayCambios={false} open={abierto} onOpenChange={abrir}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{orden ? orden.nombre : "Orden individual"}</DialogTitle>
          <DialogDescription>{orden ? orden.empresa : ocupado ? "Preparando enlace…" : "Orden de evaluación"}</DialogDescription>
        </DialogHeader>
        {orden && horario && <>
          <div className="rounded-lg bg-muted p-3 text-sm">
            <strong>{horario.numero} · {horario.fecha} · {horario.hora}</strong>
            <p>{horario.estado}</p>
          </div>
          {servicio && <div className="grid grid-cols-2 gap-2">
            {[false, true].map((rh) => <Button key={String(rh)} type="button" variant={rrhh === rh ? "default" : "outline"} aria-pressed={rrhh === rh}
              onClick={() => { cambiar(rh); escribir((rh ? telefonoRRHH(orden.contactos) : orden.telefono) || ""); avisar(""); }}>
              {rh ? "A RR. HH." : "Al trabajador"}
            </Button>)}
          </div>}
          {rrhh && !!orden.contactos?.length && <div className="flex flex-wrap gap-2">
            {orden.contactos.map((c, i) => <Button key={i} size="sm" variant="outline" aria-pressed={celular === c.telefono}
              className="h-auto max-w-full whitespace-normal" onClick={() => { escribir(c.telefono); avisar(""); }}>
              {c.nombre} · {c.telefono}
            </Button>)}
          </div>}
          <label className="grid gap-2 text-sm font-medium">
            {rrhh ? "WhatsApp de RR. HH. para que reenvíe el enlace" : "WhatsApp del trabajador"}
            <Input type="tel" autoComplete="off" placeholder="0414-1234567" value={celular} onChange={(e) => { escribir(e.target.value); avisar(""); }} />
          </label>
          {celular.trim() && !valido && <p role="alert" className="text-sm text-destructive">Revise el número de WhatsApp.</p>}
          <p className="[overflow-wrap:anywhere] whitespace-pre-line text-sm text-muted-foreground">{mensaje}</p>
          {valido || !celular.trim() ? <Button asChild>
            <a href={enlaceWhatsApp(celular, mensaje)} target="_blank" rel="noreferrer"><MessageCircle />
              {!valido ? "Elegir contacto en WhatsApp" : rrhh ? "Abrir WhatsApp de RR. HH." : "Abrir WhatsApp del trabajador"}
            </a>
          </Button> : null}
          <Button variant="outline" onClick={async () => {
            try { await navigator.clipboard.writeText(mensaje); avisar("Mensaje copiado."); }
            catch { avisar("Seleccione el texto de arriba para copiarlo."); }
          }}><Copy /> Copiar mensaje con enlace</Button>
          <p className="text-xs text-muted-foreground">Compruebe el destinatario antes de enviar en WhatsApp.</p>
        </>}
        {aviso && <p role="status" className="text-sm">{aviso}</p>}
      </DialogContent>
    </Dialog>
  </>;
}

"use client";

import { useRef, useState } from "react";
import { Building2, Copy, MessageCircle, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { telefonoTrabajador } from "@/lib/whatsapp-trabajador";
import { gestionarInvitacion } from "./invitar";

export function InvitarInicio({ abrir, web }: { abrir: boolean; web?: string }) {
  const [abierto, mostrar] = useState(abrir);
  const [empresa, nombrar] = useState("");
  const [nombre, encargado] = useState("");
  const [telefono, escribir] = useState("");
  const [url, guardar] = useState("");
  const [aviso, avisar] = useState("");
  const [qr, codigo] = useState("");
  const [ocupado, esperar] = useState(false);
  const bloqueo = useRef(false);
  const campo = useRef<HTMLInputElement>(null);
  const destino = telefonoTrabajador(telefono);
  const texto = "Hola" + (nombre.trim() ? ", " + nombre.trim() : "") +
    ". Desde OcupaVida te invitamos a registrar los datos de tu empresa y solicitar evaluaciones para tus trabajadores. Puedes completar los datos disponibles sin crear una cuenta. Enlace privado válido por 7 días desde su creación:\n" + url;
  const boton = <><Building2 aria-hidden />Invitar empresa nueva</>;
  const estilo = "w-full sm:w-auto min-h-11";
  if (web) return <Button asChild variant="outline" className={estilo}>
    <a href={web} target="_blank" rel="noreferrer" title="Abrir en ZamorApp web">{boton}</a>
  </Button>;

  async function generar() {
    if (bloqueo.current || url) return;
    if (empresa.trim().length === 1) return avisar("Escribe al menos dos caracteres o deja la empresa en blanco.");
    bloqueo.current = true;
    esperar(true);
    avisar("");
    try {
      const enlace = await gestionarInvitacion(empresa);
      if (!enlace || enlace === "retirada") throw new Error();
      guardar(enlace);
    } catch {
      avisar("No se pudo confirmar la invitación. Revisa tu conexión, tu sesión y la bandeja de Solicitudes antes de repetir.");
    } finally {
      bloqueo.current = false;
      esperar(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      avisar("Enlace copiado.");
    } catch {
      campo.current?.select();
      avisar("Selecciona y copia el enlace manualmente.");
    }
  }

  async function verQR() {
    if (qr) return codigo("");
    esperar(true);
    avisar("");
    try {
      const QR = await import("qrcode");
      codigo(await QR.toDataURL(url, { width: 512, margin: 4, errorCorrectionLevel: "M" }));
    } catch {
      avisar("No se pudo generar el QR. Puedes copiar el enlace.");
    } finally {
      esperar(false);
    }
  }

  return <div className="flex justify-end">
    <Button variant="outline" className={estilo} onClick={() => mostrar(true)}>{boton}</Button>
    <Dialog open={abierto} onOpenChange={v => { if (!ocupado) mostrar(v); }} hayCambios={false}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invitar empresa nueva</DialogTitle>
          <DialogDescription>Sin registro previo. Un enlace privado por empresa, válido por 7 días. Recibirás las solicitudes en Empresas invitadas.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 min-w-0 gap-4 text-sm">
          <label>Empresa (opcional)
            <Input value={empresa} maxLength={140} disabled={!!url || ocupado} onChange={e => nombrar(e.target.value)} placeholder="Puede completarla el encargado" />
          </label>
          {!url ? <Button disabled={ocupado} onClick={generar}>{ocupado ? "Generando…" : "Generar enlace"}</Button> : <>
            <label>Enlace privado
              <Input ref={campo} value={url} readOnly onFocus={e => e.target.select()} />
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="outline" onClick={copiar}><Copy />Copiar enlace</Button>
              <Button variant="outline" disabled={ocupado} onClick={verQR}><QrCode />{qr ? "Ocultar QR" : "Generar QR"}</Button>
            </div>
            {qr && <div className="mx-auto aspect-square w-full max-w-64 bg-contain" role="img" aria-label="QR del enlace privado de la empresa" style={{backgroundImage:"url("+qr+")"}} />}
            <fieldset className="grid grid-cols-1 min-w-0 gap-3 border-t pt-3">
              <legend className="font-semibold">Enviar sin guardar el contacto</legend>
              <label>Nombre del encargado (opcional)
                <Input maxLength={80} value={nombre} onChange={e => encargado(e.target.value)} />
              </label>
              <label>WhatsApp del encargado
                <Input type="tel" placeholder="04XX XXX XXXX o +código de país" value={telefono} onChange={e => escribir(e.target.value)} />
              </label>
              {destino ? <>
                <p>Verifica el número +{destino} y confirma el envío en WhatsApp.</p>
                <Button asChild><a target="_blank" rel="noreferrer" href={"https://wa.me/"+destino+"?text="+encodeURIComponent(texto)}><MessageCircle />Abrir WhatsApp</a></Button>
              </> : <>
                {telefono && <span role="alert">Revisa el número completo del encargado.</span>}
                <Button disabled><MessageCircle />Abrir WhatsApp</Button>
              </>}
            </fieldset>
            <p className="text-muted-foreground">Copia el enlace antes de salir de Inicio. Crear otra invitación no anula la anterior.</p>
            <Button disabled={ocupado} variant="outline" onClick={() => {
              guardar(""); nombrar(""); encargado(""); escribir(""); codigo(""); avisar("");
            }}>Nueva invitación</Button>
          </>}
          <p role="status">{aviso}</p>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}

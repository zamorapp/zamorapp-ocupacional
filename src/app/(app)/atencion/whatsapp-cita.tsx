"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, PhoneForwarded } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fichaSinTelefono, telefonosCita } from "@/lib/telefonos-cita";
import { chatTrabajador, mostrarTelefono, telefonoTrabajador } from "@/lib/whatsapp-trabajador";
import { guardarTelefonoTrabajador } from "./telefono-acciones";

export function BotonWhatsAppCita({ telefono, trabajadorId, paciente, texto, titulo, variante = "icono" }: {
  telefono: string | null; trabajadorId: string; paciente: string; texto: string; titulo: string; variante?: "icono" | "boton";
}) {
  const router = useRouter();
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [numero, setNumero] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  const opciones = telefonosCita(telefono);
  if (opciones.length === 1) {
    const href = chatTrabajador(opciones[0].numero, texto);
    return variante === "icono" ? (
      <Button size="icon" variant="ghost" className="size-8 max-sm:size-11 text-ok-texto" asChild title={titulo}>
        <a href={href} target="_blank" rel="noreferrer" aria-label={titulo}><MessageCircle /></a>
      </Button>
    ) : (
      <Button size="sm" variant="outline" className="text-ok-texto max-sm:min-h-11" asChild title={titulo}>
        <a href={href} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
      </Button>
    );
  }

  const elegir = opciones.length > 1;
  const sinTelefono = fichaSinTelefono(telefono);
  const accion = elegir ? "Elegir teléfono para WhatsApp" : "Escribir teléfono para WhatsApp";
  const Icono = elegir ? MessageCircle : PhoneForwarded;
  const abrir = (guardar: boolean) => iniciar(async () => {
    const destino = telefonoTrabajador(numero);
    if (!destino) { setError("Revisa el celular (ejemplo: 0414-1234567)."); return; }
    if (guardar) {
      const r = await guardarTelefonoTrabajador(trabajadorId, numero, telefono);
      if (!r.ok) { setError(r.mensaje); return; }
    }
    setAbierto(false);
    setNumero("");
    setError(null);
    window.open(chatTrabajador(destino, texto), "_blank", "noopener,noreferrer");
    if (guardar) router.refresh();
  });

  function mostrar() {
    setError(null);
    setNumero("");
    setAbierto(true);
  }

  return (
    <>
      {variante === "icono" ? (
        <Button type="button" size="icon" variant="ghost" className="size-8 max-sm:size-11 text-ok-texto" title={accion} aria-label={`${accion} de ${paciente}`} onClick={mostrar}><Icono /></Button>
      ) : (
        <Button type="button" size="sm" variant="outline" className="text-ok-texto max-sm:min-h-11" title={accion} onClick={mostrar}><Icono /> WhatsApp</Button>
      )}
      <Dialog open={abierto} onOpenChange={setAbierto} hayCambios={elegir ? false : undefined}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>WhatsApp para {paciente}</DialogTitle>
            <DialogDescription>
              {elegir ? "Elige el teléfono del trabajador y comprueba el chat antes de enviar el mensaje."
                : sinTelefono ? "Escribe su celular para abrir el chat. Puedes guardarlo en la ficha para la próxima vez."
                : "Revisa el teléfono en la ficha. Puedes abrir el chat con otro número sin modificarla."}
            </DialogDescription>
          </DialogHeader>
          {elegir ? (
            abierto && <SelectorTelefono key={telefono} opciones={opciones} texto={texto} cerrar={() => setAbierto(false)} />
          ) : (
            <>
              <form id={id} onSubmit={(e) => { e.preventDefault(); abrir(sinTelefono); }} className="space-y-3">
                <label className="block text-sm font-medium">Celular
                  <input type="tel" required value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="0414-1234567" autoComplete="off"
                    className="mt-1 block h-10 w-full rounded-md border bg-transparent px-2 text-sm font-normal" />
                </label>
                {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
              </form>
              <DialogFooter className="max-sm:flex-col">
                <Button type="button" variant="ghost" onClick={() => setAbierto(false)} className="max-sm:min-h-11">Cancelar</Button>
                <Button type="button" variant="outline" disabled={ocupado || !numero.trim()} onClick={() => abrir(false)} className="max-sm:min-h-11">
                  {ocupado ? <Loader2 className="animate-spin" /> : <MessageCircle />} Abrir sin guardar
                </Button>
                {sinTelefono && <Button type="submit" form={id} disabled={ocupado || !numero.trim()} className="max-sm:min-h-11">
                  {ocupado ? <Loader2 className="animate-spin" /> : <PhoneForwarded />} Guardar y abrir
                </Button>}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function SelectorTelefono({ opciones, texto, cerrar }: {
  opciones: ReturnType<typeof telefonosCita>; texto: string; cerrar: () => void;
}) {
  const id = useId();
  const [posicion, elegir] = useState<number | null>(null);
  const elegido = opciones.find(o => o.posicion === posicion);

  return (
    <>
      <fieldset className="space-y-2">
        <legend className="sr-only">Teléfono del trabajador</legend>
        {opciones.map(o => (
          <label key={o.posicion} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm has-checked:border-primary has-checked:bg-accent">
            <input type="radio" name={id} value={o.posicion} checked={o.posicion === posicion}
              onChange={() => elegir(o.posicion)} className="size-4 shrink-0 accent-primary" />
            <span className="flex flex-1 flex-wrap items-center justify-between gap-x-2">
              Teléfono {o.posicion}
              <strong className="font-medium tabular-nums">{mostrarTelefono(o.numero)}</strong>
            </span>
          </label>
        ))}
      </fieldset>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={cerrar} className="max-sm:min-h-11">Cancelar</Button>
        {elegido ? (
          <Button asChild className="max-sm:min-h-11">
            <a href={chatTrabajador(elegido.numero, texto)} target="_blank" rel="noreferrer" onClick={cerrar}>
              <MessageCircle /> Abrir WhatsApp
            </a>
          </Button>
        ) : (
          <Button type="button" disabled className="max-sm:min-h-11"><MessageCircle /> Abrir WhatsApp</Button>
        )}
      </DialogFooter>
    </>
  );
}

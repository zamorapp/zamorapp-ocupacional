"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Destinatario = { usuario: string; nombre: string; compartida: boolean };

export function ArchivoFiscal({ id, numero, existe, destinatarios, leido }: {
  id: string; numero: string; existe: boolean; destinatarios: Destinatario[]; leido: boolean;
}) {
  const router = useRouter();
  const [seleccion, setSeleccion] = useState(destinatarios.filter(d => d.compartida).map(d => d.usuario));
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const ruta = `/api/facturas-fiscales/${id}`;

  async function adjuntar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = new FormData(form);
    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || !archivo.size || archivo.size > 4 * 1024 * 1024) {
      setMensaje("Selecciona un escaneo de hasta 4 MB.");
      return;
    }
    setOcupado(true);
    setMensaje("");
    try {
      const respuesta = await fetch(ruta, { method: "POST", body: datos });
      if (!respuesta.ok) throw new Error((await respuesta.json().catch(() => null))?.error ?? "No se pudo adjuntar el escaneo.");
      form.reset();
      setMensaje("Escaneo guardado como respaldo privado.");
      router.refresh();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo adjuntar el escaneo.");
    } finally {
      setOcupado(false);
    }
  }

  async function guardarAcceso() {
    setOcupado(true);
    setMensaje("");
    try {
      const { error } = await crearClienteNavegador().rpc("compartir_factura_fiscal", { p_cobro: id, p_usuarios: seleccion });
      if (error) throw error;
      setMensaje(seleccion.length ? "Acceso actualizado. Los nuevos destinatarios reciben un aviso en el portal." : "El respaldo quedó privado.");
      router.refresh();
    } catch {
      setMensaje("No se pudo guardar el acceso. Comprueba la conexión y vuelve a cargar la nota.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="archivo-fiscal">
      <h2 id="archivo-fiscal" className="font-semibold">Documento fiscal escaneado</h2>
      {!leido ? <p className="text-sm text-muted-foreground">Conéctate a Internet para consultar el respaldo y sus destinatarios.</p> : !existe ? (
        <form onSubmit={adjuntar} className="space-y-3">
          <label className="grid gap-1 text-sm">Escaneo de la factura {numero}
            <input disabled={ocupado} required type="file" name="archivo" accept="application/pdf,image/jpeg,image/png" className="block w-full text-sm" />
          </label>
          <p className="text-xs text-muted-foreground">PDF, JPG o PNG de hasta 4 MB. Comprueba el número y la empresa antes de adjuntar.</p>
          <Button type="submit" disabled={ocupado}>{ocupado ? "Adjuntando…" : "Guardar respaldo privado"}</Button>
        </form>
      ) : (
        <>
          <Button variant="outline" asChild><a href={ruta}>Descargar copia del escaneo</a></Button>
          <fieldset className="space-y-2" disabled={ocupado}>
            <legend className="text-sm font-medium">Compartir en el portal de la empresa</legend>
            <p className="text-xs text-muted-foreground">Marca las cuentas autorizadas de RR. HH., Administración o Gerencia. El acceso dura 12 meses.</p>
            {destinatarios.length ? destinatarios.map(d => (
              <label key={d.usuario} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={seleccion.includes(d.usuario)} onChange={(e) => {
                  const checked = e.currentTarget.checked;
                  setSeleccion(previa => checked ? [...previa, d.usuario] : previa.filter(id => id !== d.usuario));
                }} /> {d.nombre}
              </label>
            )) : <p className="text-sm text-muted-foreground">Esta empresa no tiene cuentas administrativas habilitadas.</p>}
          </fieldset>
          {(destinatarios.length > 0) && <Button disabled={ocupado} onClick={guardarAcceso}>{ocupado ? "Guardando…" : "Guardar acceso y avisar"}</Button>}
        </>
      )}
      {mensaje && <p role="status" className="text-sm">{mensaje}</p>}
    </section>
  );
}

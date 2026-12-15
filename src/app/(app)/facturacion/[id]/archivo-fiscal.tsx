"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function ArchivoFiscal({ id, numero, existe, leido }: {
  id: string; numero: string; existe: boolean; leido: boolean;
}) {
  const router = useRouter();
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

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="archivo-fiscal">
      <h2 id="archivo-fiscal" className="font-semibold">Documento fiscal escaneado</h2>
      {!leido ? <p className="text-sm text-muted-foreground">Conéctate a Internet para consultar el respaldo privado.</p> : !existe ? (
        <form onSubmit={adjuntar} className="space-y-3">
          <label className="grid gap-1 text-sm">Escaneo de la factura {numero}
            <input disabled={ocupado} required type="file" name="archivo" accept="application/pdf,image/jpeg,image/png" className="block w-full text-sm" />
          </label>
          <p className="text-xs text-muted-foreground">PDF, JPG o PNG de hasta 4 MB. Comprueba el número y la empresa antes de adjuntar.</p>
          <Button type="submit" disabled={ocupado}>{ocupado ? "Adjuntando…" : "Guardar respaldo privado"}</Button>
        </form>
      ) : (
        <Button variant="outline" asChild><a href={ruta}>Descargar copia privada del escaneo</a></Button>
      )}
      {mensaje && <p role="status" className="text-sm">{mensaje}</p>}
    </section>
  );
}

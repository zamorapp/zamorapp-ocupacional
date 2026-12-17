"use client";

import { useState, type ReactNode } from "react";
import { FileCheck2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Adjunto } from "@/lib/adjuntos-tipos";
import type { DatosConsulta } from "@/lib/consultas-tipos";
import Link from "next/link";
import { asistenciaDeConsulta, rutaConAsistencia, originalPara } from "@/lib/material-informe";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { abrirEnVentana } from "@/lib/escritorio";
import { copiasDeConsulta } from "@/lib/reimpresion";
import { Reimpresion } from "./reimpresion";
import { ZONA } from "@/lib/fecha";

export function CierreFirma({ org, trabajador, consulta, revision, estado, archivos, anteriores = [], ocupado, continuar, children }: {
  org: string; trabajador: string; consulta: string; revision: number; estado: DatosConsulta["estado"];
  archivos: Adjunto[]; anteriores?: number[]; ocupado: boolean; continuar: () => void; children?: ReactNode;
}) {
  const [error, informar] = useState("");
  const [abriendo, abrir] = useState(false);
  const firmada = estado === "firmada";
  const copias = copiasDeConsulta(archivos, org, trabajador, consulta, revision, firmada, anteriores);
  const originales = archivos.flatMap(a => {
    if (copias.some(e => e.id === a.id)) return [];
    if (!a.ruta.startsWith(org + "/" + trabajador + "/")) return [];
    const previo = a.consulta_id === consulta && /^firma-presencial-(consentimiento|asistencia)-\d{6}\.(png|pdf)$/.test(a.nombre);
    const original = firmada && !previo ? originalPara(a, consulta, revision, "cierre") : null;
    const alcance = previo ? a.nombre.includes("consentimiento") ? "Consentimiento previo" : "Solo asistencia"
      : original?.alcance;
    return alcance ? [{ ...a, alcance, previo, tipo: original?.tipo }] : [];
  });
  const revisar = (ruta: string) => abrirEnVentana(async () => {
    abrir(true);
    informar("");
    try {
      const { data, error } = await crearClienteNavegador().storage.from("adjuntos").createSignedUrl(ruta, 300);
      if (!data || error) throw Error();
      return data.signedUrl;
    } catch {
      informar("No se pudo abrir el original. Revisa la conexión y los archivos privados antes de solicitar otra firma.");
      return null;
    } finally { abrir(false); }
  });
  return <section id="cierre-firma-trabajador" className="mt-4 space-y-3 rounded-xl border bg-card p-4">
    <h3 className="flex items-center gap-2 font-semibold"><PenLine className="size-5 text-primary"/>Firma del trabajador</h3>
    <Reimpresion enEditor copias={copias} consulta={consulta} revision={revision} />
    {originales.length > 0 && <div className="space-y-2 rounded-lg bg-muted p-3 text-sm">
      <p className="font-semibold">Originales privados · Atención actual</p>
      {originales.map(a => <button key={a.id} type="button" disabled={abriendo} onClick={() => void revisar(a.ruta)}
        className="flex min-h-11 w-full items-center gap-2 text-left font-medium text-primary underline">
        <FileCheck2 className="size-4 shrink-0" />
        Abrir {a.alcance}{a.tipo === "atencion" && " (individual)"} · {a.previo ? "Acto independiente" : "Revisión " + revision} · {new Intl.DateTimeFormat("es-VE",
          { dateStyle: "short", timeStyle: "short", timeZone: ZONA }).format(new Date(a.creado_en))}
      </button>)}
      {error && <p role="alert" className="text-alerta-texto">{error}</p>}
    </div>}
    {firmada && asistenciaDeConsulta(archivos, org, trabajador, consulta) && <Link href={rutaConAsistencia(consulta)} prefetch={false}
      className="inline-flex min-h-11 items-center rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary">
      Ver informe con constancia original de asistencia adjunta
    </Link>}
    <p className="text-sm">El trabajador puede firmar una sola vez en tu celular o en el suyo. Revisen el informe, la historia de esta atención y la constancia de asistencia. Puedes añadir o quitar hojas antes de firmar.</p>
    <p className="text-sm text-muted-foreground">Confirmen el consentimiento previo solo si corresponde. Comunicar resultados a la empresa requiere una decisión aparte.</p>
    <Button type="button" disabled={ocupado || abriendo} className="h-auto min-h-11 max-w-full whitespace-normal" onClick={continuar}>
      <PenLine />{firmada ? copias.some(a => a.tipo === "informe") || originales.some(a => a.tipo === "informe") ? "Revisar para una nueva firma" : "Revisar con el trabajador"
        : estado === "borrador" ? "Cerrar, firmar y revisar con el trabajador" : "Firmar y revisar con el trabajador"}
    </Button>
    {children}
  </section>;
}

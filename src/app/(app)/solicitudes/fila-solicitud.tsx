"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, Paperclip, Sparkles } from "lucide-react";
import { Aviso, CampoSelect, CampoTexto } from "@/components/app/campo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Pasos, pasosSolicitud } from "@/components/app/pasos";
import { ETIQUETA_SOLICITUD, type Solicitud } from "@/lib/solicitudes-tipos";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { atenderSolicitud } from "./acciones";
import { ahora } from "@/lib/fecha";

const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-VE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(new Date(iso));

const DOCUMENTOS = [
  ["informe", "Informe médico"],
  ["informe-trabajador", "Informe para el trabajador"],
  ["atencion", "Constancia de atención (sin diagnóstico)"],
  ["constancia", "Constancia de aptitud"],
  ["referencia", "Referencia médica"],
  ["reposo", "Reposo médico"],
] as const;

export function FilaSolicitud({ s, orgId, consultas, clinico, puedeEmitirServicios = false }: { s: Solicitud; orgId: string; consultas: { id: string; fecha: string; motivo: string | null }[]; clinico: boolean; puedeEmitirServicios?: boolean }) {
  const abierta = s.estado === "pendiente" || s.estado === "en_proceso";
  const [abrir, setAbrir] = useState(false);
  // Al editar, conservar el documento actual. Generar otro requiere una elección explícita.
  const [origen, setOrigen] = useState<"archivo" | "consulta">(!s.documento && !s.soloSalud && consultas.length && clinico ? "consulta" : "archivo");
  const [estado, accion, guardando] = useActionState(atenderSolicitud, null);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  // Un archivo propio queda solo para el personal de salud salvo que se desmarque (puede llevar diagnósticos)
  const [soloSalud, setSoloSalud] = useState(s.soloSalud);
  // El botón dice lo que de verdad va a pasar: el correo sale solo si queda respondida, con documento y la casilla marcada
  const [estadoNuevo, setEstadoNuevo] = useState<string>(abierta ? "respondida" : s.estado);
  const [archivoElegido, setArchivoElegido] = useState(false);
  const [enviarCorreo, setEnviarCorreo] = useState(false);
  const [consulta, elegirConsulta] = useState(consultas[0]?.id ?? "");
  const [documento, elegirDocumento] = useState("informe");
  const [vista, mostrarVista] = useState("");
  const [urlVista, cambiarUrl] = useState("");
  useEffect(()=>()=>{if(urlVista)URL.revokeObjectURL(urlVista);},[urlVista]);
  const [leyendo, leer] = useState(false);
  const [errorVista, avisarVista] = useState("");
  const deConsulta = origen === "consulta" && clinico && consultas.length > 0;
  const copiaLaboral = deConsulta && (documento === "constancia" || documento === "atencion");
  const privada = deConsulta ? !copiaLaboral : s.soloSalud || soloSalud;
  // Conservar ambos borradores por separado al alternar entre informe clínico y copia laboral.
  const [textoPrivado, escribirPrivado] = useState(s.soloSalud ? s.respuesta ?? "" : "");
  const [textoLaboral, escribirLaboral] = useState(s.soloSalud ? "" : s.respuesta ?? "");
  const reemplazo = !!s.documento && (deConsulta || archivoElegido);
  useEffect(() => {
    if (s.documento || s.soloSalud) setOrigen("archivo");
    setSoloSalud(s.soloSalud);
    setArchivoElegido(false);
    setEnviarCorreo(false);
    escribirPrivado(s.soloSalud ? s.respuesta ?? "" : "");
    escribirLaboral(s.soloSalud ? "" : s.respuesta ?? "");
    mostrarVista("");
    cambiarUrl("");
  }, [s.actualizadoEn, s.documento, s.soloSalud, s.respuesta]);
  const hayDocumento = Boolean(s.documento) || deConsulta || archivoElegido;
  const conCorreo = estadoNuevo === "respondida" && hayDocumento;
  const textoBoton = estadoNuevo !== "respondida" ? "Guardar" : conCorreo && enviarCorreo ? "Responder y enviar" : "Responder";
  const e = ETIQUETA_SOLICITUD[s.estado];

  // El archivo va directo del navegador a Storage (sin pasar por el servidor, que tiene límite de tamaño)
  const guardar = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const datos = new FormData(ev.currentTarget);
    const archivo = datos.get("archivo");
    datos.delete("archivo");
    if (archivo instanceof File && archivo.size > 0) {
      if (!["application/pdf", "image/jpeg", "image/png"].includes(archivo.type)) return setSubiendo("Solo PDF, JPG o PNG.");
      if (archivo.size > 10 * 1024 * 1024) return setSubiendo("El archivo pasa de 10 MB.");
      setSubiendo("Subiendo…");
      const limpio = archivo.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_").slice(-80);
      const ruta = `${orgId}/${s.empresaId}/${s.id}/${ahora()}-${limpio}`;
      const { error } = await crearClienteNavegador().storage.from("solicitudes").upload(ruta, archivo, { contentType: archivo.type });
      if (error) return setSubiendo(`No se pudo subir: ${error.message}`);
      datos.set("subido_ruta", ruta);
      datos.set("subido_nombre", archivo.name);
    }
    setSubiendo(null);
    startTransition(() => accion(datos));
  };

  return (
    <li className="rounded-xl border bg-card">
      <button type="button" onClick={() => setAbrir(!abrir)} aria-expanded={abrir} className="flex w-full flex-wrap items-start gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{s.tipo}{s.trabajador && <span className="font-normal text-muted-foreground"> · {s.trabajador}</span>}</span>
          <span className="block text-xs text-muted-foreground">{s.empresa} · {fechaHora(s.creadoEn)}</span>
          <span className="mt-1 line-clamp-2 block text-sm">{s.detalle}</span>
          {s.estado !== "pendiente" && <Pasos pasos={pasosSolicitud(s)} className="mt-1" />}
        </span>
        {s.respondidaAuto && (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 px-2 py-0.5 text-xs font-medium text-primary" title="zamorApp la respondió sola con la constancia de aptitud firmada">
            <Sparkles className="size-3" aria-hidden /> Automática
          </span>
        )}
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", e.clase)}>{e.texto}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", abrir && "rotate-180")} />
      </button>
      {abrir && puedeEmitirServicios && s.tipo === "Constancia de prestación de servicios" && (
        <div className="px-4 pb-3"><Link className="text-sm font-medium text-primary underline" href={`/imprimir/prestacion-servicios/${s.empresaId}?solicitud=${s.id}`} target="_blank">Preparar constancia de prestación de servicios</Link></div>
      )}
      {abrir && (
        <div className="space-y-4 border-t px-4 py-4">
          <p className="whitespace-pre-line text-sm">{s.detalle}</p>
          {s.soloSalud && !s.documento && <p className="text-sm text-muted-foreground">Respuesta con datos médicos: solo la ve el personal de salud.</p>}
          {s.documento && (
            <Button variant="outline" size="sm" asChild><a href={`/api/solicitudes/${s.id}`} target="_blank" rel="noreferrer"><Download /> {s.documento}</a></Button>
          )}
          <form key={s.actualizadoEn ?? s.id} onSubmit={guardar} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="actualizado_en" value={s.actualizadoEn ?? ""} />
            <CampoSelect id={`estado-${s.id}`} name="estado" etiqueta="Estado" value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value)}>
              <option value="pendiente">Pendiente</option>
              <option value="en_proceso">En proceso</option>
              <option value="respondida">Respondida</option>
              <option value="rechazada">Rechazada</option>
            </CampoSelect>
            <div>
              <Label className="mb-1.5">Documento de respuesta {s.documento && <span className="font-normal text-muted-foreground">(reemplaza el actual)</span>}</Label>
              {clinico && consultas.length > 0 && (
                <div className="mb-2 flex gap-1 text-xs">
                  {(["consulta", "archivo"] as const).map((o) => (
                    <button key={o} type="button" disabled={leyendo || guardando} onClick={() => {
                      if (o === origen) return;
                      setOrigen(o); setArchivoElegido(false); mostrarVista(""); cambiarUrl(""); setEnviarCorreo(false);
                    }} aria-pressed={origen === o} className={cn("whitespace-nowrap rounded-full border px-2.5 py-1", origen === o ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground")}>
                      {o === "consulta" ? "De una consulta" : "Subir archivo"}
                    </button>
                  ))}
                </div>
              )}
              {deConsulta ? (
                <div className="grid grid-cols-1 gap-2">
                  <select name="consulta_id" aria-label="Consulta" className="h-10 w-full rounded-md border bg-transparent px-3 text-sm" value={consulta} disabled={leyendo} onChange={e=>{elegirConsulta(e.target.value);mostrarVista("");}}>
                    {consultas.map((c) => <option key={c.id} value={c.id}>{c.fecha.split("-").reverse().join("/")} · {c.motivo ?? "Consulta"}</option>)}
                  </select>
                  <select name="documento" aria-label="Documento" className="h-10 w-full rounded-md border bg-transparent px-3 text-sm" value={documento} disabled={leyendo} onChange={e=>{elegirDocumento(e.target.value);mostrarVista("");}}>
                    {DOCUMENTOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                  {documento==="atencion" && <>
                    <Button type="button" variant="outline" disabled={leyendo} onClick={async()=>{
                      leer(true); avisarVista("");mostrarVista("");cambiarUrl("");
                      try {
                        if (!s.trabajadorId) throw Error();
                        const { data } = await crearClienteNavegador().from("consultas").select("revision")
                          .eq("id", consulta).eq("org_id", orgId).eq("empresa_id", s.empresaId)
                          .eq("trabajador_id", s.trabajadorId).eq("estado", "firmada").maybeSingle();
                        if (!data) throw Error();
                        const r=await fetch("/api/pdf",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},
                          body:JSON.stringify({rutas:[`/imprimir/atencion/${consulta}?dx=0`]})});
                        if(!r.ok) throw Error();
                        const {pdfs}=await r.json();
                        const bytes=Uint8Array.from(atob(pdfs[0]),c=>c.charCodeAt(0));
                        if(String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-")throw Error();
                        cambiarUrl(URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})));
                        mostrarVista(consulta+":"+String(data.revision??1));
                      } catch {avisarVista("No se pudo abrir la versión firmada.");} finally {leer(false);}
                    }}>Revisar copia sin diagnóstico</Button>
                    {errorVista && <p role="alert">{errorVista}</p>}
                    {vista && <>
                      <iframe key={vista} title="Copia de atención para la empresa" className="h-96 w-full rounded-lg border" src={urlVista}/>
                      <a className="text-sm text-primary underline" href={urlVista} target="_blank" rel="noopener noreferrer">Abrir la copia sin diagnóstico en otra pestaña</a>
                      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="aprobacion" value={vista} required/>
                        Como médico, revisé la copia sin diagnóstico y autorizo su entrega a {s.empresa}.</label>
                    </>}
                  </>}
                </div>
              ) : (
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm text-muted-foreground">
                  <Paperclip className="size-4" />
                  <input type="file" name="archivo" accept="application/pdf,image/jpeg,image/png" onChange={(e) => { const hay = Boolean(e.target.files?.length); setArchivoElegido(hay); if (hay) setSoloSalud(true); }} className="min-w-0 flex-1 text-sm file:hidden" />
                </label>
              )}
            </div>
            {reemplazo && (
              <label className="flex items-start gap-2 text-sm sm:col-span-2" key={deConsulta ? consulta + documento : "archivo"}>
                <input type="checkbox" name="reemplazar" value="1" required className="mt-0.5 size-4 accent-primary" />
                Confirmo que deseo reemplazar el documento actual de esta solicitud.
              </label>
            )}
            <CampoTexto id={`respuesta-${s.id}`}
              name={s.soloSalud && copiaLaboral ? "respuesta_laboral" : "respuesta"}
              etiqueta={privada ? "Respuesta para el personal de salud" : "Respuesta para la empresa"} rows={3}
              value={privada ? textoPrivado : textoLaboral} className="sm:col-span-2"
              onChange={e => (privada ? escribirPrivado : escribirLaboral)(e.target.value)}
              placeholder={privada ? "Solo la ve el personal de salud." : "Opcional. Escribe únicamente información laboral sin diagnósticos."} />
            {deConsulta ? (
              <p className="text-xs text-muted-foreground sm:col-span-2">Las constancias de aptitud y de atención las ve RR. HH. Los demás documentos llevan diagnósticos: RR. HH. solo verá «Respondida» y la respuesta queda para el personal de salud.</p>
            ) : s.soloSalud ? (
              <p className="text-xs text-muted-foreground sm:col-span-2">Esta respuesta sigue reservada al personal de salud. {clinico && consultas.length > 0 && "Para entregar una constancia a la empresa, selecciona «De una consulta» y revisa la nueva copia."}</p>
            ) : (
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="solo_salud" value="1" checked={soloSalud} onChange={(e) => setSoloSalud(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
                <span>Solo para el personal de salud <span className="block text-xs text-muted-foreground">Márcalo si la respuesta o el archivo lleva diagnósticos. RR. HH. solo verá «Respondida».</span></span>
              </label>
            )}
            {conCorreo ? (
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="enviar_correo" value="1" checked={enviarCorreo} onChange={(e) => setEnviarCorreo(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
                <span>Enviar el documento por correo al responder <span className="block text-xs text-muted-foreground">Las constancias van a los contactos de la empresa; lo que lleva diagnósticos, solo a su personal de salud. Queda en Envíos › Bitácora.</span></span>
              </label>
            ) : estadoNuevo === "respondida" ? (
              <p className="text-xs text-muted-foreground sm:col-span-2">Sin documento: no hay nada que enviar por correo.</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" disabled={guardando || leyendo || (deConsulta && documento==="atencion" && !vista) || subiendo === "Subiendo…"}>{guardando ? "Guardando…" : textoBoton}</Button>
              {subiendo ? <span className="text-sm text-muted-foreground">{subiendo}</span> : <Aviso resultado={estado} />}
              {!subiendo && estado?.aviso && (
                <p className="rounded-md bg-aviso/15 px-3 py-2 text-sm text-aviso-texto">
                  {estado.aviso} <Link href="/envios/bitacora" className="underline">Reintentar desde Envíos › Bitácora</Link>
                </p>
              )}
            </div>
          </form>
        </div>
      )}
    </li>
  );
}

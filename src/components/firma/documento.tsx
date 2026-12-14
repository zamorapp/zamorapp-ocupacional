"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { camposCompletos, camposConsentimiento } from "@/lib/consentimiento-informe";
import { ConsentimientoAlPie, EditorConsentimiento } from "./consentimiento-informe";
import { SolicitarFirma, type FirmaRecibida } from "./solicitar";
import { huella } from "@/lib/firma-presencial";
import { subirAdjunto } from "@/lib/preparar-archivo";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { org:string; trabajador:string; consulta: string; tipo: string; revision: number; titulo: string; nombre: string; fecha: string };
type Aplicada = { firma:FirmaRecibida; texto:string };

function instantanea(p:Props, caja:HTMLElement){
  const hoja=caja.closest(".hoja");
  if(!caja.isConnected||!hoja)throw Error("La hoja cambió. Cierra la solicitud y revisa el documento.");
  // Se vincula el contenido de la vista, incluida la fecha seleccionada. La firma se excluye de su propia huella.
  const contenido=Array.from(hoja.parentElement!.querySelectorAll(".hoja")).map(h=>{
    const copia=h.cloneNode(true) as HTMLElement;
    copia.querySelectorAll("[data-firma-trabajador],.print\\:hidden,script,style").forEach(n=>n.remove());
    // El PDF se vuelve a renderizar en otra sesión. Conservamos la fecha y
    // el archivo privado exacto, sin la hora automática ni el token temporal.
    if (!new URLSearchParams(location.search).has("impreso")) {
      copia.querySelectorAll('[data-prueba="fecha-impresion"]').forEach(n => {
        n.textContent = n.textContent?.replace(/[, ]+\d{1,2}:\d{2}.*$/, "") ?? "";
      });
    }
    return [copia.textContent,Array.from(copia.querySelectorAll("img"), i => {
      const src = i.getAttribute("src");
      if (!src || !i.hasAttribute("data-archivo-clinico")) return src;
      const u = new URL(src, location.href);
      u.searchParams.delete("token");
      return [i.dataset.archivoClinico, u.href];
    })];
  });
  return JSON.stringify([p.consulta,p.tipo,p.revision,p.nombre,p.fecha,location.pathname,location.search,contenido]);
}

export function FirmaEnDocumento(p:Props){
  const ref=useRef<HTMLDivElement>(null);
  const [caja,ubicar]=useState<HTMLElement|null>(null);
  const [aplicada,fijar]=useState<Aplicada|null>(null);
  const [espacio, situar] = useState<HTMLElement | null>(null);
  const [integrar, activar] = useState(true);
  const [campos, editar] = useState<string[]>(() => camposConsentimiento.map(() => ""));
  const conjunto = !!espacio && integrar;
  const completo = camposCompletos(campos);
  const [aviso,avisar]=useState("");
  const [archivo,estadoArchivo]=useState<"guardando"|"guardado"|"pendiente"|null>(null);
  useEffect(()=>{
    if(!caja || !ref.current) return;
    const marca=ref.current;
    let secuencia = 0;
    const actualizar = () => {
      const n = ++secuencia;
      delete marca.dataset.ejemplar;
      if (!caja.isConnected) return;
      void huella(instantanea(p, caja)).then(resumen => {
        if (n === secuencia) marca.dataset.ejemplar = resumen;
      }).catch(() => {});
    };
    const obs = new MutationObserver(actualizar);
    obs.observe(caja.closest(".hoja")!, { subtree:true, characterData:true, childList:true, attributes:true, attributeFilter:["src"] });
    actualizar();
    return () => { ++secuencia; obs.disconnect(); delete marca.dataset.ejemplar; };
  },[caja,p]);
  async function archivar(aplicada:Aplicada){
    const {firma,texto}=aplicada;
    estadoArchivo("guardando");
    try{
      if(!caja || instantanea(p,caja)!==texto || !p.org) throw Error();
      const informe = p.tipo === "informe";
      const nombre="ejemplar-"+p.tipo+"-"+(informe ? p.consulta+"-" : "")+"r"+p.revision+"-"+firma.numero+".pdf";
      const fotos = informe && caja.closest(".hoja")?.querySelector("[data-fotos-consulta]") ?
        Array.from(caja.closest(".hoja")!.querySelectorAll<HTMLElement>("[data-foto]"), f =>
          ({ id: f.dataset.foto, nota: f.querySelector("[data-pie-foto]")?.textContent ?? "" })) : undefined;
      const bloque = caja.closest(".hoja")?.querySelector("[data-integrado]");
      const consentimiento = bloque ? Array.from(bloque.querySelectorAll("[data-apartado]"), a => a.textContent ?? "") : undefined;
      if (consentimiento && (!informe || !camposCompletos(consentimiento))) throw Error();
      const sb=crearClienteNavegador();
      const descripcion = p.titulo+" · Ejemplar firmado por el trabajador · Revisión "+p.revision;
      const q = sb.from("adjuntos").select("id").eq("org_id",p.org).eq("trabajador_id",p.trabajador)
        .eq("nombre",nombre).eq("tipo_mime","application/pdf").eq("descripcion",descripcion);
      const {data,error}=await (informe ? q.is("consulta_id", null) : q.eq("consulta_id",p.consulta)).limit(1);
      if(error) throw Error();
      if(!data?.length){
        const respuesta=await fetch("/api/pdf",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},
          body:JSON.stringify({rutas:[location.pathname+location.search],ejemplar:{imagen:firma.imagen,resumen:firma.resumen,fotos,consentimiento}})});
        if(!respuesta.ok || instantanea(p,caja)!==texto) throw Error();
        const blob=await respuesta.blob();
        if(blob.type!=="application/pdf" || blob.size<100 || instantanea(p,caja)!==texto) throw Error();
        await subirAdjunto(sb,{orgId:p.org,trabajadorId:p.trabajador,consultaId:informe ? undefined : p.consulta,
          descripcion},
          new File([blob],nombre,{type:"application/pdf"}));
      }
      estadoArchivo("guardado");
    }catch{estadoArchivo("pendiente");}
  }
  useEffect(()=>{
    const raiz=ref.current?.parentElement;
    if(!raiz)return;
    const destinos=raiz.querySelectorAll<HTMLElement>(".hoja [data-firma-trabajador]");
    ubicar(destinos.length===1?destinos[0]:null);
    const pie = p.tipo === "informe" && destinos.length === 1
      ? destinos[0].closest(".hoja")?.querySelector<HTMLElement>("[data-espacio-consentimiento]") : null;
    situar(pie ?? null);
    const salir=()=>fijar(null);
    window.addEventListener("pagehide",salir);
    return ()=>window.removeEventListener("pagehide",salir);
  },[p.tipo]);
  useEffect(() => {
    if (!espacio || aplicada) return;
    const restaurar = (evento: Event) => {
      const textos: unknown = (evento as CustomEvent).detail;
      if (!camposCompletos(textos)) return;
      editar(textos);
      activar(true);
    };
    espacio.addEventListener("ejemplar-consentimiento", restaurar);
    espacio.dataset.receptor = "listo";
    return () => {
      espacio.removeEventListener("ejemplar-consentimiento", restaurar);
      delete espacio.dataset.receptor;
    };
  }, [espacio, aplicada]);
  useEffect(()=>{
    if(!aplicada||!caja)return;
    const validar=()=>{
      if(!caja.isConnected||instantanea(p,caja)!==aplicada.texto) {
        // Retirar incluso si la impresión empieza antes de que React vuelva a renderizar.
        caja.querySelector("img")?.setAttribute("hidden","");
        fijar(null);avisar("Cambió el documento. Revisa el contenido y pide otra firma.");
      }
    };
    const observer=new MutationObserver(validar);
    if(ref.current?.parentElement)observer.observe(ref.current.parentElement,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:["src"]});
    validar();window.addEventListener("beforeprint",validar);
    return ()=>{observer.disconnect();window.removeEventListener("beforeprint",validar);};
  },[aplicada,caja,p]);
  const firma=aplicada?.firma;
  async function listoParaFirmar() {
    if (conjunto && (!completo || !espacio?.querySelector("[data-integrado]"))) {
      throw Error("Completa los cuatro apartados y revisa la hoja con el trabajador.");
    }
    const fotos = caja?.closest(".hoja")?.querySelectorAll<HTMLImageElement>("img[data-archivo-clinico]");
    try {
      await Promise.all(Array.from(fotos ?? [], img => img.decode()));
    } catch {
      throw Error("Falta una foto o el consentimiento. Vuelve a cargar el informe antes de firmar.");
    }
    return true;
  }
  return <div className="print:hidden" ref={ref} data-consentimiento-pendiente={conjunto && !completo ? "" : undefined}>
    {espacio && !firma && <EditorConsentimiento campos={campos} activo={integrar} activar={activar} editar={editar} />}
    {espacio && conjunto && completo && createPortal(<ConsentimientoAlPie campos={campos} />, espacio)}
    {caja&&<div className="mx-auto mb-3 flex max-w-[216mm] flex-wrap items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm text-[#092442] [color-scheme:light]">
      {!firma?<SolicitarFirma key={conjunto ? "conjunto" : "documento"} motivo={conjunto ? "informeConsentimiento" : "documento"}
        deshabilitado={conjunto && !completo} antes={listoParaFirmar} etiqueta={conjunto ? "Firmar consentimiento e informe" : p.tipo==="informe"?"Firmar este informe":"Firma del trabajador"} contexto={()=>instantanea(p,caja)}
        lectura={p.titulo+" · "+p.nombre+"\nFecha de atención "+p.fecha.split("-").reverse().join("/")+" · Revisión "+p.revision+
        (conjunto ? "\nUna sola firma para esta versión del informe y el consentimiento que figura al pie." : "") +
        "\nAntes de continuar, muestra a la persona la hoja completa, incluida la declaración sobre su firma. Si necesita leerla otra vez, cancela y vuelve a la vista previa."}
        confirmar={async recibida=>{
          const texto = instantanea(p, caja);
          if (await huella(texto) !== recibida.resumen || instantanea(p, caja) !== texto) {
            throw Error("Cambió el contenido. Revisa de nuevo la hoja y solicita otra firma.");
          }
          const ejemplar={firma:recibida,texto};
          fijar(ejemplar);avisar("");void archivar(ejemplar);
        }}/>:
        <button type="button" disabled={archivo==="guardando"} onClick={()=>{fijar(null);avisar("");estadoArchivo(null);}} className="min-h-10 rounded-lg border px-3">Retirar de la vista</button>}
      <p role="status" className="min-w-56 flex-1">{!firma?(conjunto ? (completo ? "Revisen el consentimiento al pie y las fotos. La firma aparecerá en la línea del trabajador." : "Completa los cuatro apartados para incluir el consentimiento y habilitar la firma conjunta.") : p.tipo==="informe"?"La firma se aplicará solo a esta versión del informe. Revisa la selección de fotos.":"La persona debe leer la hoja. Al confirmar, el ejemplar firmado se archivará en la consulta.") :
        archivo==="guardado"?"Ejemplar firmado guardado en los archivos privados del trabajador.":
        archivo==="guardando"?"Archivando el ejemplar firmado. Mantén esta página abierta…":
        "No se confirmó el archivo. Guarda o imprime esta copia antes de salir."} Los envíos automáticos no incluyen el trazo ni la selección privada de fotos.</p>
      {aplicada && archivo==="pendiente" && <button type="button" className="rounded-lg border p-2" onClick={()=>void archivar(aplicada)}>Reintentar archivo</button>}
      {aviso&&<p role="status">{aviso}</p>}
      {firma&&createPortal(
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="Firma manuscrita del trabajador" src={firma.imagen} style={{height:"100%",width:"100%",objectFit:"contain"}}/>,caja)}
    </div>}
  </div>;
}

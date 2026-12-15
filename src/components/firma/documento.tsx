"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { decisionValida, MAX_RESULTADOS, resultadosValidos, rotuloDecision, type DecisionResultados } from "@/lib/resultados-firma";
import { camposCompletos, camposConsentimiento } from "@/lib/consentimiento-informe";
import { ConsentimientoAlPie, EditorConsentimiento } from "./consentimiento-informe";
import { SolicitarFirma, type FirmaRecibida } from "./solicitar";
import { huella } from "@/lib/firma-presencial";
import { subirAdjunto } from "@/lib/preparar-archivo";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { org:string; trabajador:string; consulta: string; tipo: string; revision: number; titulo: string; nombre: string; fecha: string; anexos?: { tipo: string; titulo: string }[] };
type Aplicada = { firma:FirmaRecibida; texto:string };

// Cada anexo puede producir más de una copia. La lista viene de la misma
// consulta autorizada, nunca de un documento que ya se firmó.
function destinosDe(p: Props, raiz: HTMLElement) {
  const anexos = p.anexos ?? [];
  const secciones = Array.from(raiz.querySelectorAll<HTMLElement>("[data-firma-anexo]"));
  const destinos = Array.from(raiz.querySelectorAll<HTMLElement>(".hoja [data-firma-trabajador]"));
  const principales = destinos.filter(c => !c.closest("[data-firma-anexo]"));
  if (principales.length !== 1 || destinos[0] !== principales[0] ||
      anexos.length !== secciones.length || (anexos.length && p.tipo !== "informe")) return [];
  for (const [i, s] of secciones.entries()) {
    if (s.dataset.firmaAnexo !== anexos[i].tipo || s.dataset.tituloFirma !== anexos[i].titulo ||
        !destinos.some(c => c.closest("[data-firma-anexo]") === s)) return [];
  }
  return destinos;
}

function instantanea(p:Props, caja:HTMLElement, respuesta?:boolean){
  const hoja=caja.closest(".hoja");
  const raiz=hoja?.parentElement;
  if(!caja.isConnected||!raiz || destinosDe(p,raiz)[0] !== caja)throw Error("La hoja cambió. Cierra la solicitud y revisa el documento.");
  // Se vincula el contenido de la vista, incluida la fecha seleccionada. La firma se excluye de su propia huella.
  const contenido=Array.from(raiz.querySelectorAll(".hoja")).map(h=>{
    const copia=h.cloneNode(true) as HTMLElement;
    const decision = copia.querySelector("[data-decision-impresa]");
    if (decision && respuesta !== undefined) decision.textContent = rotuloDecision(respuesta);
    const n = copia.querySelectorAll("[data-firma-trabajador]").length;
    copia.querySelectorAll("[data-firma-trabajador],.print\\:hidden,script,style").forEach(n=>n.remove());
    // El PDF se vuelve a renderizar en otra sesión. Conservamos la fecha y
    // el archivo privado exacto, sin la hora automática ni el token temporal.
    if (!new URLSearchParams(location.search).has("impreso")) {
      copia.querySelectorAll('[data-prueba="fecha-impresion"]').forEach(n => {
        n.textContent = n.textContent?.replace(/[, ]+\d{1,2}:\d{2}.*$/, "") ?? "";
      });
    }
    return [h.closest<HTMLElement>("[data-firma-anexo]")?.dataset.firmaAnexo, n, copia.textContent,Array.from(copia.querySelectorAll("img"), i => {
      const src = i.getAttribute("src");
      if (!src || !i.hasAttribute("data-archivo-clinico")) return src;
      const u = new URL(src, location.href);
      u.searchParams.delete("token");
      return [i.dataset.archivoClinico, u.href];
    })];
  });
  return JSON.stringify([p.org,p.trabajador,p.consulta,p.tipo,p.revision,p.nombre,p.fecha,p.anexos,location.pathname,location.search,contenido]);
}

export function FirmaEnDocumento(p:Props){
  const ref=useRef<HTMLDivElement>(null);
  const [destinos,ubicar]=useState<HTMLElement[]>([]);
  const caja=destinos[0];
  const lote=!!p.anexos?.length;
  const lista=p.anexos?.map(a=>a.titulo).join(" · ");
  const espacioLista = lote ? caja?.closest(".hoja")?.querySelector("[data-lista-documentos]") : null;
  const [aplicada,fijar]=useState<Aplicada|null>(null);
  const pieResultados = caja?.closest(".hoja")?.querySelector<HTMLElement>("[data-espacio-resultados]");
  const empresa = pieResultados?.dataset.espacioResultados;
  const [propuesta, redactar] = useState("");
  const [reconstruida, restaurarDecision] = useState<DecisionResultados | null>(null);
  const resultados = propuesta.trim();
  const decidir = !!empresa && resultadosValidos(resultados);
  const incorrecto = !!resultados && !decidir;
  const destinatario = "Coordinación Médica de " + empresa;
  const decision = aplicada?.firma.autorizaResultados ?? reconstruida?.autoriza;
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
      if (!caja.isConnected || !marca.parentElement) return;
      const vigentes = destinosDe(p, marca.parentElement);
      if (vigentes.length !== destinos.length || vigentes.some((el,i) => el !== destinos[i])) return;
      void huella(instantanea(p, caja)).then(resumen => {
        if (n === secuencia) marca.dataset.ejemplar = resumen;
      }).catch(() => {});
    };
    const obs = new MutationObserver(actualizar);
    obs.observe(marca.parentElement!, { subtree:true, characterData:true, childList:true, attributes:true,
      attributeFilter:["src","data-titulo-firma","data-firma-anexo","data-firma-trabajador"] });
    actualizar();
    return () => { ++secuencia; obs.disconnect(); delete marca.dataset.ejemplar; };
  },[caja,p,destinos]);
  async function archivar(aplicada:Aplicada){
    const {firma,texto}=aplicada;
    estadoArchivo("guardando");
    try{
      if(!caja || instantanea(p,caja)!==texto || !p.org) throw Error();
      const informe = p.tipo === "informe";
      const nombre="ejemplar-"+p.tipo+"-"+p.consulta+"-r"+p.revision+"-"+firma.numero+".pdf";
      const fotos = informe && caja.closest(".hoja")?.querySelector("[data-fotos-consulta]") ?
        Array.from(caja.closest(".hoja")!.querySelectorAll<HTMLElement>("[data-foto]"), f =>
          ({ id: f.dataset.foto, nota: f.querySelector("[data-pie-foto]")?.textContent ?? "" })) : undefined;
      const bloque = caja.closest(".hoja")?.querySelector("[data-integrado]");
      const consentimiento = bloque ? Array.from(bloque.querySelectorAll("[data-apartado]"), a => a.textContent ?? "") : undefined;
      if (consentimiento && (!informe || !camposCompletos(consentimiento))) throw Error();
      const autorizacion = decidir ? { texto: resultados, autoriza: firma.autorizaResultados } : undefined;
      if (decidir && (!informe || !decisionValida(autorizacion))) throw Error();
      const sb=crearClienteNavegador();
      const descripcion = p.titulo+" · Ejemplar firmado por el trabajador · Revisión "+p.revision;
      const q = sb.from("adjuntos").select("id").eq("org_id",p.org).eq("trabajador_id",p.trabajador)
        .eq("nombre",nombre).eq("tipo_mime","application/pdf").eq("descripcion",descripcion);
      const {data,error}=await q.is("consulta_id", null).limit(1);
      if(error) throw Error();
      if(!data?.length){
        const respuesta=await fetch("/api/pdf",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},
          body:JSON.stringify({rutas:[location.pathname+location.search],ejemplar:{imagen:firma.imagen,resumen:firma.resumen,fotos,consentimiento,resultados:autorizacion}})});
        if(!respuesta.ok || instantanea(p,caja)!==texto) throw Error();
        const blob=await respuesta.blob();
        if(blob.type!=="application/pdf" || blob.size<100 || instantanea(p,caja)!==texto) throw Error();
        await subirAdjunto(sb,{orgId:p.org,trabajadorId:p.trabajador,
          descripcion},
          new File([blob],nombre,{type:"application/pdf"}));
      }
      estadoArchivo("guardado");
    }catch{estadoArchivo("pendiente");}
  }
  useEffect(()=>{
    const raiz=ref.current?.parentElement;
    if(!raiz)return;
    const areas=destinosDe(p,raiz);
    ubicar(areas);
    const pie = p.tipo === "informe" && areas.length
      ? areas[0].closest(".hoja")?.querySelector<HTMLElement>("[data-espacio-consentimiento]") : null;
    situar(pie ?? null);
    const salir=()=>fijar(null);
    window.addEventListener("pagehide",salir);
    return ()=>window.removeEventListener("pagehide",salir);
  },[p]);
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
  useEffect(() => {
    if (!pieResultados || aplicada) return;
    // El navegador de impresión reconstruye el texto. El trazo se incorpora
    // en el servidor únicamente después de verificar la huella final completa.
    const restaurar = (evento: Event) => {
      const d: unknown = (evento as CustomEvent).detail;
      if (!decisionValida(d) || !navigator.webdriver) return;
      redactar(d.texto);
      restaurarDecision(d);
    };
    pieResultados.addEventListener("ejemplar-resultados", restaurar);
    pieResultados.dataset.receptor = "listo";
    return () => {
      pieResultados.removeEventListener("ejemplar-resultados", restaurar);
      delete pieResultados.dataset.receptor;
    };
  }, [pieResultados, aplicada]);
  useEffect(()=>{
    if(!aplicada||!caja)return;
    const validar=()=>{
      const raiz=ref.current?.parentElement;
      const actuales=raiz ? destinosDe(p,raiz) : [];
      if(caja.isConnected && actuales.length === destinos.length && actuales.every((el,i)=>el===destinos[i]) &&
         instantanea(p,caja)===aplicada.texto) return;
      // Retirar de todas las copias incluso si ya empezó la impresión.
      destinos.forEach(c=>c.querySelector("img")?.setAttribute("hidden",""));
      fijar(null);avisar("Cambió el documento. Revisa el contenido y pide otra firma.");
    };
    const observer=new MutationObserver(validar);
    if(ref.current?.parentElement)observer.observe(ref.current.parentElement,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:["src","data-titulo-firma","data-firma-anexo","data-firma-trabajador"]});
    validar();window.addEventListener("beforeprint",validar);
    return ()=>{observer.disconnect();window.removeEventListener("beforeprint",validar);};
  },[aplicada,caja,p,destinos]);
  const firma=aplicada?.firma;
  async function listoParaFirmar() {
    if (incorrecto || reconstruida || (decidir && (!pieResultados?.querySelector("[data-decision-impresa]") ||
        pieResultados.querySelector("[data-propuesta-impresa]")?.textContent !== resultados))) {
      throw Error("Revisa los resultados propuestos en el informe antes de pedir la firma.");
    }
    if (lote && (!espacioLista || !espacioLista.textContent?.includes(lista ?? ""))) {
      throw Error("No se pudo comprobar la lista de documentos del informe. Vuelve a abrir la vista.");
    }
    if (conjunto && (!completo || !espacio?.querySelector("[data-integrado]"))) {
      throw Error("Completa los cuatro apartados y revisa la hoja con el trabajador.");
    }
    const fotos = ref.current?.parentElement?.querySelectorAll<HTMLImageElement>(".hoja img");
    try {
      await Promise.all(Array.from(fotos ?? [], img => img.decode()));
    } catch {
      throw Error("Falta una foto o el consentimiento. Vuelve a cargar el informe antes de firmar.");
    }
    return true;
  }
  return <div className="print:hidden" ref={ref} data-destinos-firma={destinos.length} data-consentimiento-pendiente={conjunto && !completo ? "" : undefined}>
    {espacioLista && createPortal(<p className="mt-1 text-[8pt] leading-tight">
      <b>Documentos revisados con el informe. </b>{lista}
    </p>, espacioLista)}
    {lote && !caja && <p role="alert">No se pudieron comprobar todas las líneas de firma. Vuelve a revisar las hojas elegidas.</p>}
    {espacio && !firma && <EditorConsentimiento campos={campos} activo={integrar} activar={activar} editar={editar} />}
    {espacio && conjunto && completo && createPortal(<ConsentimientoAlPie campos={campos} />, espacio)}
    {empresa && !firma && <section className="mx-auto mb-3 max-w-[216mm] space-y-2 rounded-xl border bg-white p-4 text-sm text-[#092442] [color-scheme:light]">
      <label className="block font-semibold" htmlFor="propuesta-resultados">Resultados para la {destinatario} (opcional)</label>
      <p>Escribe solo los resultados que propones comunicar. El trabajador los revisará y decidirá en el celular. Puede firmar aunque elija «No». Al dejarlo vacío no se solicita autorización.</p>
      <input id="propuesta-resultados" data-texto-resultados="" value={propuesta} maxLength={MAX_RESULTADOS}
        onChange={e=>{redactar(e.target.value); restaurarDecision(null);}} autoComplete="off" className="w-full rounded-lg border p-3"
        placeholder="Resultados concretos que revisará el trabajador" />
      {incorrecto && <p role="alert">Escribe los resultados con caracteres visibles o deja el campo vacío.</p>}
      <p className="text-xs">Esta decisión queda en la copia privada. No envía el informe ni da acceso al portal de la empresa.</p>
    </section>}
    {pieResultados && decidir && createPortal(<div className="mt-1 break-inside-avoid text-[8.5pt] leading-snug [overflow-wrap:anywhere]">
      <b>Autorización para comunicar resultados.</b> ¿Autorizo al médico tratante a enviar a la {destinatario} únicamente los siguientes resultados de la evaluación del {p.fecha.split("-").reverse().join("/")}?
      <p className="whitespace-pre-wrap" data-propuesta-impresa="">{resultados}</p>
      <strong data-decision-impresa="">{rotuloDecision(decision)}</strong>
    </div>, pieResultados)}
    {caja&&<div className="mx-auto mb-3 flex max-w-[216mm] flex-wrap items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm text-[#092442] [color-scheme:light]">
      {!firma?<SolicitarFirma key={JSON.stringify([conjunto,decidir])} decidirResultados={decidir} motivo={lote ? (conjunto ? "informeAnexosConsentimiento" : "informeAnexos") : conjunto ? "informeConsentimiento" : "documento"}
        deshabilitado={incorrecto || !!reconstruida || (conjunto && !completo)} antes={listoParaFirmar} etiqueta={lote ? "Firmar documentos seleccionados" : conjunto ? "Firmar consentimiento e informe" : p.tipo==="informe"?"Firmar este informe":"Firma del trabajador"} contexto={()=>instantanea(p,caja)}
        lectura={p.titulo+" · "+p.nombre+"\nFecha de atención "+p.fecha.split("-").reverse().join("/")+" · Revisión "+p.revision+
        (conjunto ? "\nUna sola firma para esta versión del informe y el consentimiento que figura al pie." : "") +
        (lote ? "\nLa firma también acreditará asistencia y recepción en estos documentos de la misma consulta\n"+lista : "") +
        (decidir ? "\nDecisión aparte sobre el envío de estos resultados a la "+destinatario+"\n"+resultados :
          "\nEsta firma no autoriza enviar resultados a terceros.") +
        "\nMuestra todas las hojas y las declaraciones al trabajador. Si necesita leerlas otra vez, cancela y vuelve a la vista previa."}
        confirmar={async recibida=>{
          const texto = instantanea(p, caja);
          if (await huella(texto) !== recibida.resumen || instantanea(p, caja) !== texto) {
            throw Error("Cambió el contenido. Revisa de nuevo la hoja y solicita otra firma.");
          }
          if (decidir !== (typeof recibida.autorizaResultados === "boolean")) throw Error("Revisa la decisión sobre resultados.");
          // El QR vincula la propuesta mostrada. La respuesta sellada aporta la elección.
          const final = instantanea(p,caja,recibida.autorizaResultados);
          const resumen = await huella(final);
          if (instantanea(p,caja) !== texto) throw Error("La vista cambió. Revisa el contenido y solicita otra firma.");
          const ejemplar={firma:{...recibida,resumen},texto:final};
          flushSync(()=>fijar(ejemplar));avisar("");void archivar(ejemplar);
        }}/>:
        <button type="button" disabled={archivo==="guardando"} onClick={()=>{fijar(null);avisar("");estadoArchivo(null);}} className="min-h-10 rounded-lg border px-3">Retirar de la vista</button>}
      <p role="status" className="min-w-56 flex-1">{!firma?(conjunto ? (completo ? "Revisen el consentimiento al pie y las fotos. La firma aparecerá en la línea del trabajador." : "Completa los cuatro apartados para incluir el consentimiento y habilitar la firma conjunta.") : p.tipo==="informe"?"La firma se aplicará solo a esta versión del informe. Revisa la selección de fotos.":"La persona debe leer la hoja. Al confirmar, el ejemplar firmado se archivará en la consulta.") :
        archivo==="guardado"?"Ejemplar firmado guardado en los archivos privados del trabajador.":
        archivo==="guardando"?"Archivando el ejemplar firmado. Mantén esta página abierta…":
        "No se confirmó el archivo. Guarda o imprime esta copia antes de salir."} Los envíos automáticos no incluyen el trazo ni la selección privada de fotos.</p>
      {aplicada && archivo==="pendiente" && <button type="button" className="rounded-lg border p-2" onClick={()=>void archivar(aplicada)}>Reintentar archivo</button>}
      {aviso&&<p role="status">{aviso}</p>}
      {firma&&destinos.map((destino,i)=>createPortal(
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="Firma manuscrita del trabajador" src={firma.imagen} style={{height:"100%",width:"100%",objectFit:"contain"}}/>,destino,i))}
    </div>}
  </div>;
}

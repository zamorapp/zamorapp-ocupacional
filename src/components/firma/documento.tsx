"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SolicitarFirma, type FirmaRecibida } from "./solicitar";

type Props = { consulta: string; tipo: string; revision: number; titulo: string; nombre: string; fecha: string };
type Aplicada = { firma:FirmaRecibida; texto:string };

function instantanea(p:Props, caja:HTMLElement){
  const hoja=caja.closest(".hoja");
  if(!caja.isConnected||!hoja)throw Error("La hoja cambió. Cierra la solicitud y revisa el documento.");
  // Se vincula el contenido de la vista, incluida la fecha seleccionada. La firma se excluye de su propia huella.
  const contenido=Array.from(hoja.parentElement!.querySelectorAll(".hoja")).map(h=>{
    const copia=h.cloneNode(true) as HTMLElement;
    copia.querySelectorAll("[data-firma-trabajador],.print\\:hidden,script,style").forEach(n=>n.remove());
    return [copia.textContent,Array.from(copia.querySelectorAll("img"),i=>i.getAttribute("src"))];
  });
  return JSON.stringify([p.consulta,p.tipo,p.revision,p.nombre,p.fecha,location.pathname,location.search,contenido]);
}

export function FirmaEnDocumento(p:Props){
  const ref=useRef<HTMLDivElement>(null);
  const [caja,ubicar]=useState<HTMLElement|null>(null);
  const [aplicada,fijar]=useState<Aplicada|null>(null);
  const [aviso,avisar]=useState("");
  useEffect(()=>{
    const raiz=ref.current?.parentElement;
    if(!raiz)return;
    const destinos=raiz.querySelectorAll<HTMLElement>(".hoja [data-firma-trabajador]");
    ubicar(destinos.length===1?destinos[0]:null);
    const salir=()=>fijar(null);
    window.addEventListener("pagehide",salir);
    return ()=>window.removeEventListener("pagehide",salir);
  },[]);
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
  return <div className="print:hidden" ref={ref}>
    {caja&&<div className="mx-auto mb-3 flex max-w-[216mm] flex-wrap items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm text-[#092442] [color-scheme:light]">
      {!firma?<SolicitarFirma motivo="documento" etiqueta="Firma del trabajador" contexto={()=>instantanea(p,caja)}
        lectura={p.titulo+" · "+p.nombre+"\nFecha de atención "+p.fecha.split("-").reverse().join("/")+" · Revisión "+p.revision+
        "\nAntes de continuar, muestra a la persona la hoja completa, incluida la declaración sobre su firma. Si necesita leerla otra vez, cancela y vuelve a la vista previa."}
        confirmar={async recibida=>{fijar({firma:recibida,texto:instantanea(p,caja)});avisar("");}}/>:
        <button type="button" onClick={()=>{fijar(null);avisar("");}} className="min-h-10 rounded-lg border px-3">Retirar firma</button>}
      <p className="min-w-56 flex-1">{firma?"Firma colocada. Guarda el PDF o imprime esta copia ahora. Si sales o cambias la hoja, se retira.":"Permite leer la hoja completa antes de activar la firma."} La firma solo se incluye en esta impresión o PDF. El envío automático genera otra copia sin este trazo.</p>
      {aviso&&<p role="status">{aviso}</p>}
      {firma&&createPortal(
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="Firma manuscrita del trabajador" src={firma.imagen} style={{height:"100%",width:"100%",objectFit:"contain"}}/>,caja)}
    </div>}
  </div>;
}

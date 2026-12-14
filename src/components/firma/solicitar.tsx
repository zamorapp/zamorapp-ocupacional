"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PenLine, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DURACION, huella, imagenFirma, motivosFirma, pedirFirma, type MotivoFirma, type SolicitudFirma } from "@/lib/firma-presencial";
import { URL_WEB } from "@/lib/escritorio-actualizar";
import { ahora } from "@/lib/fecha";
import { CodigoFirma, LectorQR } from "./codigos";

export type FirmaRecibida = { imagen: string; resumen: string; instante: number; numero: string };

type Props = {
  motivo: MotivoFirma;
  etiqueta: string;
  contexto: () => string;
  antes?: () => Promise<boolean>;
  lectura: ReactNode;
  confirmar: (firma: FirmaRecibida) => Promise<void>;
  deshabilitado?: boolean;
};
export function SolicitarFirma({motivo, etiqueta, contexto, antes, lectura, confirmar, deshabilitado}:Props) {
  const conjunta=motivo==="informeConsentimiento";
  const paraDocumento=motivo==="documento" || conjunta;
  const modal=useRef<HTMLDialogElement>(null);
  const [abierto, abrir]=useState(false);
  const [sesion, iniciar]=useState<SolicitudFirma|null>(null);
  const [firma, recibir]=useState<FirmaRecibida|null>(null);
  const [aceptado, aceptar]=useState(false);
  const [guardando, guardar]=useState(false);
  const [error, aviso]=useState("");
  const [segundos, tiempo]=useState(0);
  const activa=useRef<SolicitudFirma|null>(null);
  const ciclo=useRef(0);
  const inicio=useRef(0);
  function cerrar(){
    ciclo.current++;activa.current?.cancelar();activa.current=null;
    abrir(false);iniciar(null);recibir(null);aceptar(false);guardar(false);aviso("");
    modal.current?.close();
  }
  useEffect(()=>{
    const borrar=()=>cerrar();
    const cancelar=()=>{ciclo.current++;activa.current?.cancelar();};
    window.addEventListener("pagehide",borrar);
    return ()=>{window.removeEventListener("pagehide",borrar);cancelar();};
  },[]);
  useEffect(()=>{
    if(!sesion || guardando)return;
    const tick=()=>{
      const quedan=Math.ceil((DURACION-(ahora()-inicio.current))/1000);
      if(quedan<=0 || quedan>DURACION/1000){cerrar();aviso("Solicitud vencida. Vuelve a iniciar la firma.");}
      else tiempo(quedan);
    };
    tick();const t=setInterval(tick,1000);return ()=>clearInterval(t);
  },[sesion,guardando]);
  const verificar=async(s:SolicitudFirma)=>{
    if(activa.current!==s || s.motivo!==motivo || ahora()-inicio.current>=DURACION || ahora()<inicio.current || (await huella(contexto()))!==s.resumen)
      throw Error("La solicitud venció o cambió el contenido. Cancela y pide una nueva firma.");
  };
  async function preparar() {
    const n=ciclo.current;
    aviso("");guardar(true);
    try{
      if(antes && !await antes()) throw Error("Guarda la consulta antes de continuar.");
      if(ciclo.current!==n)return;
      abrir(true);modal.current?.showModal();
    }catch(e){aviso(e instanceof Error?e.message:"No se pudo preparar la firma.");}
    finally{guardar(false);}
  }
  async function solicitar(){
    if(!aceptado||guardando)return;
    const n=ciclo.current;
    guardar(true);aviso("");
    try {
      const s=await pedirFirma(motivo,contexto());
      if(n!==ciclo.current){s.cancelar();return;}
      inicio.current=ahora();activa.current=s;iniciar(s);tiempo(300);
    }catch(e){aviso(e instanceof Error?e.message:"No se pudo preparar el código.");}
    finally{guardar(false);}
  }
  async function leer(valor:string){
    if(!sesion)return;
    await verificar(sesion);
    const trazo=await sesion.recibir(valor,contexto());
    if(activa.current===sesion) recibir({imagen:imagenFirma(trazo),resumen:sesion.resumen,instante:ahora(),numero:sesion.numero});
  }
  async function aplicar(){
    if(!firma||!sesion||guardando)return;
    guardar(true);aviso("");
    try{
      await verificar(sesion);
      if(activa.current!==sesion)return;
      await confirmar(firma);cerrar();
    }catch(e){aviso(e instanceof Error?e.message:"No se pudo registrar la firma.");}
    finally{guardar(false);}
  }
  return <div className="print:hidden">
    <Button type="button" disabled={deshabilitado||guardando} variant="outline" onClick={preparar}><PenLine/>{etiqueta}</Button>
    {!abierto && error && <p role="alert" className="text-sm text-alerta-texto">{error}</p>}
    <dialog aria-label={motivosFirma[motivo]} ref={modal} onCancel={e=>{e.preventDefault();if(!guardando)cerrar();}}
      className="fixed inset-0 m-auto max-h-[96dvh] w-[min(96vw,750px)] max-w-none overflow-auto rounded-2xl bg-white p-0 text-[#102e49] shadow-2xl backdrop:bg-[#071e35] [color-scheme:light]">
      {abierto&& <div className="space-y-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-[#00635c]"><ShieldCheck size={18}/>ZamorApp · Firma presencial</span>
          {sesion&&<span className="font-mono text-sm">Vence en {Math.floor(segundos/60)}:{String(segundos%60).padStart(2,"0")}</span>}
        </div>
        <h2 className="text-xl font-semibold">{motivosFirma[motivo]}</h2>
        {!sesion ? <>
          <div className="space-y-3 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-base leading-relaxed">{lectura}</div>
          <label className="flex gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-teal-700" checked={aceptado} onChange={e=>aceptar(e.target.checked)}/>
            {conjunta
              ? "Verifiqué la identidad. La persona leyó el consentimiento y el informe médico, pudo preguntar y desea firmar esta versión de ambos."
              : "Verifiqué la identidad. La persona leyó el contenido, pudo preguntar y quiere firmar."}</label>
        </> : <>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#e4f6f3] px-4 py-2 text-sm">Código de control <strong className="font-mono text-xl">{sesion.numero}</strong></div>
          {!firma ? <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <CodigoFirma valor={(process.env.NEXT_PUBLIC_ESCRITORIO==="1"?URL_WEB:location.origin)+"/firma-presencial#"+sesion.valor}/>
            <div className="space-y-3 text-sm">
              <p><b>1.</b> Escanea el código con tu celular. Sin internet, utiliza la pantalla «Firma presencial» preparada de antemano.</p>
              <p><b>2.</b> Comprueba el número y entrega el celular para que la persona firme.</p>
              <p><b>3.</b> Muestra el código de respuesta a la cámara de la computadora.</p>
              {conjunta && <p>El celular debe mostrar «Consentimiento e informe médico». Si no lo reconoce, abre «Firma presencial» con internet y vuelve a escanear.</p>}
              <LectorQR recibir={leer}/>
            </div>
          </div> : <>
            <p>Verifica el trazo y el código con el trabajador antes de confirmar.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={firma.imagen} alt="Vista previa de la firma recibida" className="mx-auto h-32 max-w-full rounded-xl border border-slate-200 bg-white object-contain"/>
            <div className="whitespace-pre-line text-sm">{lectura}</div>
          </>}
        </>}
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <button type="button" disabled={guardando} className="min-h-11 px-2 text-sm underline" onClick={cerrar}>Cancelar sin firmar</button>
          {(!sesion||firma)&&<button type="button" className="min-h-11 rounded-xl bg-[#006e68] px-4 font-semibold text-white disabled:opacity-50"
            disabled={!aceptado||guardando} onClick={firma?aplicar:solicitar}>{guardando?"Procesando…":!firma?"Activar firma en celular":paraDocumento?"Colocar firma en el documento":"Guardar en la consulta"}</button>}
        </div>
      </div>}
    </dialog>
  </div>;
}

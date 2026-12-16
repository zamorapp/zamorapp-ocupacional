"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, PenLine, RotateCcw, ShieldCheck } from "lucide-react";
import { CodigoFirma, LectorQR } from "@/components/firma/codigos";
import estilos from "./firma.module.css";
import { DURACION, encajarFirma, marcoFirma, motivosFirma, pintarFirma, sellarRespuesta, simplificar, solicitudDe, type Trazos } from "@/lib/firma-presencial";

const mensajes = {
  asistencia: "Confirmo únicamente mi asistencia. Esta firma no corresponde al informe ni al consentimiento.",
  consentimiento: "Leí la explicación, pude preguntar y autorizo voluntariamente al profesional a examinarme con la finalidad descrita.",
  documento: "Leí el documento en la computadora y acepto firmar esta versión.",
  informeConsentimiento: "Confirmo que autoricé el examen antes de realizarlo. Leí el consentimiento y el informe, pude preguntar y acepto firmar esta versión.",
  informeAnexos: "Revisé el informe y cada documento de la lista en la pantalla del profesional. Confirmo mi asistencia y la recepción de esas copias. Acepto que mi firma aparezca en cada una.",
  informeAnexosConsentimiento: "Confirmo que autoricé el examen antes de realizarlo. Leí el consentimiento y pude preguntar. Revisé el informe y cada documento de la lista en la pantalla del profesional. Confirmo mi asistencia y la recepción de esas copias. Acepto que mi firma aparezca en cada una.",
};

export default function FirmaPresencial() {
  const [sol, cambiar] = useState<ReturnType<typeof solicitudDe> | null>(null);
  const [qr, mostrar] = useState("");
  const [acepta, marcar] = useState(false);
  const [autorizaResultados, decidir] = useState<boolean>();
  const [error, avisar] = useState("");
  const [listo, listoParaFirmar] = useState(false);
  const [ocupado, procesar] = useState(false);
  const [offline, disponible] = useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const rutas=useRef<Trazos>([]);
  const marco=useRef({ancho:260,alto:132});
  const faltaDecision=sol?.decidirResultados && autorizaResultados===undefined;
  const escribiendo=!!sol && !qr && !faltaDecision;
  const dedo=useRef<number | null>(null);
  const ciclo=useRef(0);
  const limpiar=useCallback(()=>{
    dedo.current=null;
    rutas.current=[];
    if (canvas.current) pintarFirma(canvas.current,[]);
    listoParaFirmar(false);avisar("");
  },[]);
  const cerrar=useCallback(()=>{
    ciclo.current++;limpiar();marcar(false);decidir(undefined);mostrar("");cambiar(null);procesar(false);
  },[limpiar]);
  const abrir=useCallback((texto:string)=>{
    // Incluso una solicitud incompatible invalida el trazo y la aceptación anteriores.
    cerrar();
    cambiar(solicitudDe(texto));
  },[cerrar]);
  useEffect(()=>{
    document.title="Firma presencial · ZamorApp";
    function iniciar() {
      if (!location.hash) return;
      const clave=location.hash;
      history.replaceState(null,"",location.pathname);
      try { abrir(clave); } catch {avisar("Solicitud no válida. Pide un nuevo código.");}
    }
    iniciar();
    window.addEventListener("hashchange",iniciar);
    window.addEventListener("pagehide",cerrar);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.ready.then(async registro=>{
      registro.active?.postMessage("preparar-firma");
    }).catch(()=>{});
    const listo=(e:MessageEvent)=>{if(e.data==="firma-lista")disponible(true);};
    navigator.serviceWorker?.addEventListener("message",listo);
    return ()=>{window.removeEventListener("hashchange",iniciar);window.removeEventListener("pagehide",cerrar);navigator.serviceWorker?.removeEventListener("message",listo);};
  },[abrir,cerrar]);
  useEffect(()=>{
    if(!sol)return;
    const t=setTimeout(()=>{cerrar();avisar("Tiempo agotado. Pide una nueva solicitud.");},DURACION);
    return ()=>clearTimeout(t);
  },[sol,cerrar]);

  useEffect(()=>{
    const c=canvas.current;
    if (!escribiendo || !c) return;
    const ajustar=()=>{
      if (!rutas.current.length) return;
      const {width,height}=c.getBoundingClientRect();
      if (!width || !height) return;
      dedo.current=null;
      marco.current=marcoFirma(width,height,rutas.current);
      pintarFirma(c,rutas.current,marco.current);
    };
    const vista=new ResizeObserver(ajustar);
    vista.observe(c);
    return ()=>vista.disconnect();
  },[escribiendo,sol]);

  function cambiarDecision() {
    if (ocupado) return;
    limpiar();
    marcar(false);
    decidir(undefined);
  }

  function punto(e:PointerEvent<HTMLCanvasElement>){
    if (dedo.current!==e.pointerId)return;
    const c=e.currentTarget,b=c.getBoundingClientRect(),linea=rutas.current.at(-1)!;
    const {ancho,alto}=marco.current;
    const eje=(fraccion:number,lado:number,centro:number)=>
      Math.round(centro + Math.max(2-lado/2,Math.min(lado/2-2,(fraccion-.5)*lado)));
    const x=eje((e.clientX-b.left)/b.width,ancho,128);
    const y=eje((e.clientY-b.top)/b.height,alto,64);
    if(linea.length>=1600 || (linea.at(-1)?.[0]===x && linea.at(-1)?.[1]===y))return;
    linea.push([x,y]);pintarFirma(c,rutas.current,marco.current);
  }
  async function firmar(){
    if(!sol||!escribiendo||!acepta||ocupado||dedo.current!==null)return;
    const numero=ciclo.current;
    procesar(true);
    try{
      const datos=await sellarRespuesta(sol.valor,simplificar(encajarFirma(rutas.current)),acepta,autorizaResultados);
      if(numero===ciclo.current){limpiar();mostrar(datos);}
    } catch(e){if(numero===ciclo.current)avisar(e instanceof Error?e.message:"No se pudo confirmar.");}
    finally{if(numero===ciclo.current)procesar(false);}
  }
  const decision=autorizaResultados ? "Autorizo solo los resultados indicados." : "No autorizo el envío de resultados.";
  return <main data-firma={escribiendo?"trazo":undefined} className={`${estilos.pagina} min-h-dvh bg-[#eef6f8] px-4 py-5 text-[#102e49] [color-scheme:light]`}>
    <div className="mx-auto max-w-lg">
      <header className="mb-5 flex items-center justify-between gap-2">
        <span className="text-xl font-extrabold tracking-tight">Zamor<span className="text-[#c34221]">App</span></span>
        <span className="flex items-center gap-1 text-xs font-semibold text-[#00635c]"><ShieldCheck size={17}/>Firma presencial</span>
      </header>
      <section className="space-y-4 rounded-3xl border border-[#d3e1e6] bg-white p-5 shadow-sm">
        {!sol ? <>
          <PenLine className="text-[#006e68]" size={32}/>
          <h1 className="text-2xl font-semibold">Listo para recibir una firma</h1>
          <p className="text-sm">Usa tu celular o el del profesional. Elige «Escanear solicitud» y apunta al código de un solo uso que aparece en la computadora.</p>
          <LectorQR posterior recibir={async valor=>abrir(valor)}/>
          <p role="status" className="text-sm">{offline?"Disponible sin internet en este navegador.":"Abre esta página con internet antes del primer uso sin conexión."}</p>
        </> : <>
          <div className={escribiendo ? estilos.datos : undefined}>
            <div className="flex items-center justify-between gap-2"><span className="text-xs uppercase tracking-wider">Código de control</span>
              <strong className="rounded-lg bg-[#def6f1] px-3 py-1 font-mono text-lg text-[#005c55]">{sol.numero}</strong></div>
            <h1 className="mt-3 text-xl font-bold">{motivosFirma[sol.motivo]}</h1>
          </div>
          {qr ? <>
            {sol.decidirResultados && <p className="text-sm font-semibold">{decision}</p>}
            <p className="text-sm">Muestra este código a la cámara de la computadora. Espera la confirmación del profesional antes de borrar.</p>
            <CodigoFirma valor={qr}/>
            <button type="button" onClick={cerrar} className="w-full rounded-xl bg-[#092442] py-3 font-semibold text-white">Terminar y borrar</button>
          </> : faltaDecision ? <>
            <p className="text-sm">Compara los códigos y revisa la empresa y los resultados escritos en la computadora. Si tienes dudas, pregunta antes de decidir.</p>
            <div className="space-y-3" role="group" aria-labelledby="pregunta-resultados">
              <h2 id="pregunta-resultados" className="font-semibold">¿Autorizas al médico tratante a enviar solo esos resultados a la coordinación médica de esa empresa?</h2>
              <p className="text-sm">Puedes firmar con cualquiera de las dos respuestas. Esta decisión no autoriza el envío del informe completo ni de fotos.</p>
              <button type="button" data-autoriza-resultados="si" onClick={()=>decidir(true)}
                className="w-full rounded-xl border border-[#006e68] px-3 py-3 text-left font-semibold text-[#005c55]">Sí, autorizo solo los resultados que revisé</button>
              <button type="button" data-autoriza-resultados="no" onClick={()=>decidir(false)}
                className="w-full rounded-xl border border-[#006e68] px-3 py-3 text-left font-semibold text-[#005c55]">No autorizo el envío de resultados</button>
            </div>
            <button type="button" className={estilos.cancelar} onClick={cerrar}>Cancelar sin firmar</button>
          </> : <>
            <div className={estilos.lectura}>
              {sol.decidirResultados ?
                <div className="mb-2 flex flex-wrap items-center gap-x-2 text-sm">
                  <span className="font-semibold">{decision}</span>
                  <button type="button" className="min-h-11 underline" disabled={ocupado} onClick={cambiarDecision}>Cambiar decisión{listo && " y borrar firma"}</button>
                </div> :
                <p className="mb-3 text-sm">Compara los códigos y lee el texto completo en la computadora. Puedes preguntar o no firmar.</p>}
              <label className="flex items-start gap-3 text-sm font-medium"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#006e68]" checked={acepta} disabled={ocupado} onChange={e=>marcar(e.target.checked)}/>{mensajes[sol.motivo]}</label>
            </div>
            <div className={estilos.lienzo}>
              <span className="pointer-events-none absolute inset-x-5 bottom-[20%] border-b border-[#b2cdd0]"/>
              {!listo&&<span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-base font-medium text-[#42626c]"><PenLine size={26} aria-hidden/>Firma aquí con el dedo</span>}
              <canvas width={1040} height={528} aria-label="Firma con el dedo" className="absolute inset-0 block h-full w-full touch-none select-none" ref={canvas}
                onPointerDown={e=>{if(ocupado||dedo.current!==null||!e.isPrimary)return;
                  if(rutas.current.length>=25){avisar("Demasiados trazos. Borra y vuelve a firmar.");return;}
                  if (!rutas.current.length) {
                    const {width,height}=e.currentTarget.getBoundingClientRect();
                    marco.current=marcoFirma(width,height,[]);
                  }
                  e.currentTarget.setPointerCapture(e.pointerId);dedo.current=e.pointerId;rutas.current.push([]);listoParaFirmar(true);avisar("");punto(e);}}
                onPointerMove={punto} onPointerUp={e=>{punto(e);if(dedo.current===e.pointerId)dedo.current=null;}}
                onLostPointerCapture={e=>{if(dedo.current===e.pointerId)dedo.current=null;}}/>
            </div>
            <div className={estilos.acciones}>
              <button type="button" onClick={limpiar} disabled={ocupado} className="inline-flex min-h-11 items-center gap-2 px-1 text-sm"><RotateCcw size={16}/>Borrar</button>
              <button type="button" onClick={firmar} disabled={ocupado||!acepta||!listo} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#006e68] px-4 font-semibold text-white disabled:bg-slate-500"><Check size={18}/>Confirmar firma</button>
            </div>
            <button type="button" className={estilos.cancelar} onClick={cerrar}>Cancelar sin firmar</button>
          </>}
        </>}
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
      </section>
      <p className="px-3 py-4 text-center text-xs leading-5 text-slate-600">Solo para esta solicitud. El trazo se borra al terminar o al caducar el código. Esta pantalla no muestra tu historia clínica.</p>
    </div>
  </main>;
}

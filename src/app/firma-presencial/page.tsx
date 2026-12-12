"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, PenLine, RotateCcw, ShieldCheck } from "lucide-react";
import { CodigoFirma, LectorQR } from "@/components/firma/codigos";
import { DURACION, motivosFirma, pintarFirma, sellarRespuesta, simplificar, solicitudDe, type Trazos } from "@/lib/firma-presencial";

const mensajes = {
  asistencia: "Confirmo que recibí la atención indicada en la pantalla del profesional.",
  consentimiento: "Leí la explicación en la computadora, pude preguntar y acepto voluntariamente la consulta descrita.",
  documento: "Leí el documento en la computadora y acepto firmar esta versión.",
};

export default function FirmaPresencial() {
  const [sol, cambiar] = useState<ReturnType<typeof solicitudDe> | null>(null);
  const [qr, mostrar] = useState("");
  const [acepta, marcar] = useState(false);
  const [error, avisar] = useState("");
  const [listo, listoParaFirmar] = useState(false);
  const [ocupado, procesar] = useState(false);
  const [offline, disponible] = useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const rutas=useRef<Trazos>([]);
  const dedo=useRef<number | null>(null);
  const ciclo=useRef(0);
  const limpiar=useCallback(()=>{
    dedo.current=null;
    rutas.current=[];
    if (canvas.current) pintarFirma(canvas.current,[]);
    listoParaFirmar(false);avisar("");
  },[]);
  const cerrar=useCallback(()=>{
    ciclo.current++;limpiar();marcar(false);mostrar("");cambiar(null);procesar(false);
  },[limpiar]);
  const abrir=useCallback((texto:string)=>{
    const peticion=solicitudDe(texto);
    cerrar();cambiar(peticion);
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

  function punto(e:PointerEvent<HTMLCanvasElement>){
    if (dedo.current!==e.pointerId)return;
    const c=e.currentTarget,b=c.getBoundingClientRect(),linea=rutas.current.at(-1)!;
    const x=Math.round(Math.max(0,Math.min(255,(e.clientX-b.left)*260/b.width-2)));
    const y=Math.round(Math.max(0,Math.min(127,(e.clientY-b.top)*132/b.height-2)));
    if(linea.length>=1600 || (linea.at(-1)?.[0]===x && linea.at(-1)?.[1]===y))return;
    linea.push([x,y]);pintarFirma(c,rutas.current);
  }
  async function firmar(){
    if(!sol||!acepta||ocupado||dedo.current!==null)return;
    const numero=ciclo.current;
    procesar(true);
    try{
      const datos=await sellarRespuesta(sol.valor,simplificar(rutas.current));
      if(numero===ciclo.current){limpiar();mostrar(datos);}
    } catch(e){avisar(e instanceof Error?e.message:"No se pudo confirmar.");}
    finally{procesar(false);}
  }
  return <main className="min-h-dvh bg-[#eef6f8] px-4 py-5 text-[#102e49] [color-scheme:light]">
    <div className="mx-auto max-w-lg">
      <header className="mb-5 flex items-center justify-between gap-2">
        <span className="text-xl font-extrabold tracking-tight">Zamor<span className="text-[#c34221]">App</span></span>
        <span className="flex items-center gap-1 text-xs font-semibold text-[#00635c]"><ShieldCheck size={17}/>Firma presencial</span>
      </header>
      <section className="space-y-4 rounded-3xl border border-[#d3e1e6] bg-white p-5 shadow-sm">
        {!sol ? <>
          <PenLine className="text-[#006e68]" size={32}/>
          <h1 className="text-2xl font-semibold">Listo para recibir una firma</h1>
          <p className="text-sm">Abre la solicitud en la computadora y apunta el celular al código. Después entrega esta pantalla a quien va a firmar.</p>
          <LectorQR posterior recibir={async valor=>abrir(valor)}/>
          <p role="status" className="text-sm">{offline?"Disponible sin internet en este navegador.":"Abre esta página con internet antes del primer uso sin conexión."}</p>
        </> : <>
          <div className="flex items-center justify-between gap-2"><span className="text-xs uppercase tracking-wider">Código de control</span>
            <strong className="rounded-lg bg-[#def6f1] px-3 py-1 font-mono text-lg text-[#005c55]">{sol.numero}</strong></div>
          <h1 className="text-xl font-bold">{motivosFirma[sol.motivo]}</h1>
          {qr ? <>
            <p className="text-sm">Muestra este código a la cámara de la computadora. Espera la confirmación del profesional antes de borrar.</p>
            <CodigoFirma valor={qr}/>
            <button type="button" onClick={cerrar} className="w-full rounded-xl bg-[#092442] py-3 font-semibold text-white">Terminar y borrar</button>
          </> : <>
            <p className="text-sm">Comprueba que los números coincidan y lee el texto completo en la computadora. Puedes pedir aclaraciones o no firmar.</p>
            <label className="flex items-start gap-3 text-sm font-medium"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#006e68]" checked={acepta} onChange={e=>marcar(e.target.checked)}/>{mensajes[sol.motivo]}</label>
            <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
              <span className="pointer-events-none absolute inset-x-4 bottom-[18%] border-b border-slate-300"/>
              {!listo&&<span className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-sm text-slate-600">Firma aquí con el dedo</span>}
              <canvas width={1040} height={528} aria-label="Firma con el dedo" className="relative block h-auto w-full touch-none select-none" ref={canvas}
                onPointerDown={e=>{if(ocupado||dedo.current!==null||!e.isPrimary)return;
                  if(rutas.current.length>=25){avisar("Demasiados trazos. Borra y vuelve a firmar.");return;}
                  e.currentTarget.setPointerCapture(e.pointerId);dedo.current=e.pointerId;rutas.current.push([]);listoParaFirmar(true);avisar("");punto(e);}}
                onPointerMove={punto} onPointerUp={e=>{punto(e);if(dedo.current===e.pointerId)dedo.current=null;}}
                onLostPointerCapture={e=>{if(dedo.current===e.pointerId)dedo.current=null;}}/>
            </div>
            <div className="flex justify-between gap-3">
              <button type="button" onClick={limpiar} disabled={ocupado} className="inline-flex min-h-11 items-center gap-2 px-1 text-sm"><RotateCcw size={16}/>Borrar</button>
              <button type="button" onClick={firmar} disabled={ocupado||!acepta||!listo} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#006e68] px-4 font-semibold text-white disabled:bg-slate-500"><Check size={18}/>Confirmar firma</button>
            </div>
            <button type="button" className="min-h-11 w-full text-sm underline" onClick={cerrar}>Cancelar sin firmar</button>
          </>}
        </>}
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
      </section>
      <p className="px-3 py-4 text-center text-xs leading-5 text-slate-600">Solo para esta solicitud. El trazo se borra al terminar o al caducar el código. Esta pantalla no muestra tu historia clínica.</p>
    </div>
  </main>;
}

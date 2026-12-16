"use client";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PenLine, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { DURACION, huella, imagenFirma, motivosFirma, pedirFirma, type MotivoFirma, type SolicitudFirma } from "@/lib/firma-presencial";
import { URL_WEB } from "@/lib/escritorio-actualizar";
import { ahora } from "@/lib/fecha";
import { CodigoFirma, LectorQR } from "./codigos";

export type FirmaRecibida = { imagen: string; resumen: string; instante: number; numero: string; autorizaResultados?: boolean };

type Celular = "profesional" | "trabajador";
const paginaFirma = URL_WEB + "/firma-presencial";

// El primer QR abre únicamente la pantalla pública. La solicitud se genera después
// de revisar el contenido, de modo que su vigencia no se gaste preparando el equipo.
function PrepararCelular() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [fallo, avisar] = useState(false);
  useEffect(() => {
    if (lienzo.current) {
      void QRCode.toCanvas(lienzo.current, paginaFirma, { margin: 4, scale: 6 })
        .catch(() => avisar(true));
    }
  }, []);
  return <div className="grid grid-cols-1 items-center gap-3 rounded-xl border p-3 text-sm sm:grid-cols-[144px_1fr]">
    {!fallo && <canvas ref={lienzo} role="img" aria-label="QR para abrir la pantalla pública de firma" data-qr="preparacion"
      className="mx-auto aspect-square !h-auto !w-full max-w-36 rounded-lg bg-white" />}
    <div className={fallo ? "sm:col-span-2" : ""}>
      <p className="font-semibold text-primary">Preparación del celular</p>
      <p>{fallo ? "Abre esta dirección con internet." : "Con internet, pide al trabajador que abra esta página con la cámara de su celular. Este QR solo abre «Firma presencial»."}</p>
      <p className="my-1 break-all text-xs text-muted-foreground">{paginaFirma}</p>
      <p>Si ya está preparada, puede abrirla sin internet en el mismo navegador.</p>
    </div>
  </div>;
}

type Props = {
  motivo: MotivoFirma;
  etiqueta: string;
  contexto: () => string;
  antes?: () => Promise<boolean>;
  lectura: ReactNode;
  confirmar: (firma: FirmaRecibida) => Promise<void>;
  deshabilitado?: boolean;
  decidirResultados?: boolean;
};
export function SolicitarFirma({motivo, etiqueta, contexto, antes, lectura, confirmar, deshabilitado, decidirResultados=false}:Props) {
  const conjunta=motivo==="informeConsentimiento" || motivo==="informeAnexosConsentimiento";
  const conAnexos=motivo==="informeAnexos" || motivo==="informeAnexosConsentimiento";
  const paraDocumento=motivo==="documento" || conjunta || conAnexos;
  const grupoCelular=useId();
  const [celular, elegirCelular]=useState<Celular>("profesional");
  const delTrabajador=celular==="trabajador";
  const modal=useRef<HTMLDialogElement>(null);
  const [abierto, abrir]=useState(false);
  const [sesion, iniciar]=useState<SolicitudFirma|null>(null);
  const [firma, recibir]=useState<FirmaRecibida|null>(null);
  const [aceptado, aceptar]=useState(false);
  const [listaRevisada, revisarLista]=useState<string|null>(null);
  const listo=aceptado && (!conAnexos || listaRevisada!==null);
  const [guardando, guardar]=useState(false);
  const [error, aviso]=useState("");
  const [segundos, tiempo]=useState(0);
  const activa=useRef<SolicitudFirma|null>(null);
  const ciclo=useRef(0);
  const inicio=useRef(0);
  const cambiarCelular=useCallback((siguiente: Celular)=>{
    ciclo.current++;activa.current?.cancelar();activa.current=null;
    iniciar(null);recibir(null);aceptar(false);revisarLista(null);aviso("");
    elegirCelular(siguiente);
    modal.current?.scrollTo(0,0);
  },[]);
  const cerrar=useCallback(()=>{
    cambiarCelular("profesional");
    abrir(false);guardar(false);
    modal.current?.close();
  },[cambiarCelular]);
  useEffect(()=>{
    const borrar=()=>cerrar();
    const cancelar=()=>{ciclo.current++;activa.current?.cancelar();};
    window.addEventListener("pagehide",borrar);
    return ()=>{window.removeEventListener("pagehide",borrar);cancelar();};
  },[cerrar]);
  useEffect(()=>{
    if(!sesion || guardando)return;
    const tick=()=>{
      const quedan=Math.ceil((DURACION-(ahora()-inicio.current))/1000);
      if(quedan<=0 || quedan>DURACION/1000){cerrar();aviso("Solicitud vencida. Vuelve a iniciar la firma.");}
      else tiempo(quedan);
    };
    tick();const t=setInterval(tick,1000);return ()=>clearInterval(t);
  },[sesion,guardando,cerrar]);
  const verificar=async(s:SolicitudFirma)=>{
    if(activa.current!==s || s.motivo!==motivo || s.decidirResultados!==decidirResultados || ahora()-inicio.current>=DURACION || ahora()<inicio.current || (await huella(contexto()))!==s.resumen)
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
  function confirmarLista(marcada:boolean) {
    aviso("");
    try { revisarLista(marcada ? contexto() : null); }
    catch { revisarLista(null); aviso("Revisa los documentos antes de continuar."); }
  }
  async function solicitar(){
    if(!listo||guardando)return;
    const n=ciclo.current;
    guardar(true);aviso("");
    try {
      const contenido=contexto();
      if(conAnexos && listaRevisada!==contenido) {
        aceptar(false);revisarLista(null);
        throw Error("Los documentos cambiaron. Cancela y revisen de nuevo cada documento.");
      }
      const s=await pedirFirma(motivo,contenido,undefined,decidirResultados);
      if(n!==ciclo.current){s.cancelar();return;}
      inicio.current=ahora();activa.current=s;iniciar(s);tiempo(DURACION/1000);
      modal.current?.scrollTo(0,0);
    }catch(e){aviso(e instanceof Error?e.message:"No se pudo preparar el código.");}
    finally{guardar(false);}
  }
  async function leer(valor:string){
    if(!sesion)return;
    await verificar(sesion);
    const trazo=await sesion.recibir(valor,contexto());
    if(activa.current===sesion) recibir({
      imagen:imagenFirma(trazo),resumen:sesion.resumen,instante:ahora(),numero:sesion.numero,
      autorizaResultados:sesion.autorizaResultados,
    });
  }
  async function aplicar(){
    if(!firma||!sesion||guardando)return;
    guardar(true);aviso("");
    try{
      await verificar(sesion);
      if(activa.current!==sesion)return;
      if (sesion.decidirResultados && typeof firma.autorizaResultados!=="boolean") throw Error("Falta la decisión del trabajador sobre los resultados.");
      await confirmar(firma);cerrar();
    }catch(e){aviso(e instanceof Error?e.message:"No se pudo registrar la firma.");}
    finally{guardar(false);}
  }
  return <div className="print:hidden">
    <Button type="button" disabled={deshabilitado||guardando} variant="outline" onClick={preparar}><PenLine/>{etiqueta}</Button>
    {!abierto && error && <p role="alert" className="text-sm text-alerta-texto">{error}</p>}
    <dialog aria-label={motivosFirma[motivo]} ref={modal} onCancel={e=>{e.preventDefault();if(!guardando)cerrar();}}
      className="fixed inset-0 m-auto max-h-[96dvh] w-[min(96vw,750px)] max-w-none overflow-auto rounded-2xl bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-[#071e35]/80">
      {abierto&& <div className="space-y-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-primary"><ShieldCheck size={18}/>ZamorApp · Firma presencial</span>
          {sesion&&<span className="font-mono text-sm">Vence en {Math.floor(segundos/60)}:{String(segundos%60).padStart(2,"0")}</span>}
        </div>
        <h2 className="text-xl font-semibold">{motivosFirma[motivo]}</h2>
        {!sesion ? <>
          <fieldset className="space-y-2" disabled={guardando}>
            <legend className="font-medium">¿Qué celular usará el trabajador?</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(["profesional","trabajador"] as const).map(opcion=>
                <label key={opcion} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium has-checked:border-primary has-checked:bg-primary/10 focus-within:ring-2 focus-within:ring-primary">
                  <input type="radio" name={grupoCelular} value={opcion} checked={opcion===celular}
                    className="size-4 shrink-0 accent-primary" onChange={()=>cambiarCelular(opcion)}/>
                  {opcion==="trabajador" ? "Celular del trabajador" : "Mi celular"}
                </label>)}
            </div>
          </fieldset>
          {delTrabajador ? <PrepararCelular/> : <p className="text-sm text-muted-foreground">Abre «Firma presencial» en tu celular. Si ya lo preparaste, puedes usarlo sin internet en el mismo navegador.</p>}
          <div className="space-y-3 whitespace-pre-line wrap-anywhere rounded-xl bg-muted p-4 text-base leading-relaxed">{lectura}</div>
          {decidirResultados && <p className="text-sm">Revisen la empresa y los resultados escritos. El trabajador decidirá en el celular si autoriza su envío a la coordinación médica. Podrá firmar con cualquiera de las dos respuestas.</p>}
          <label className="flex gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-primary" disabled={guardando} checked={aceptado} onChange={e=>aceptar(e.target.checked)}/>
            {conjunta
              ? "Verifiqué la identidad y la autorización previa al examen. La persona leyó el consentimiento y el informe, pudo preguntar y desea firmar esta versión."
              : conAnexos
                ? "Verifiqué la identidad. La persona leyó el informe y sus anexos, pudo preguntar y desea firmarlos. El consentimiento se trata por separado."
                : "Verifiqué la identidad. La persona leyó el contenido, pudo preguntar y quiere firmar."}</label>
          {conAnexos && <label className="flex gap-3 text-sm">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" disabled={guardando} checked={listaRevisada!==null} onChange={e=>confirmarLista(e.target.checked)}/>
            Revisamos juntos la lista. La persona confirma su asistencia y la recepción de estas copias y acepta que su firma aparezca en cada documento.
          </label>}
        </> : <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
            <strong>{delTrabajador ? "Celular del trabajador" : "Mi celular"}</strong>
            <button type="button" disabled={guardando} className="min-h-11 underline disabled:opacity-50"
              onClick={()=>cambiarCelular(delTrabajador ? "profesional" : "trabajador")}>
              {firma ? "Descartar trazo y cambiar de celular" : "Cancelar solicitud y cambiar de celular"}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm">Código de control <strong className="font-mono text-xl">{sesion.numero}</strong></div>
          {!firma ? <>
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <p className="text-center text-sm font-semibold text-primary">Solicitud de firma · Un solo uso</p>
              <CodigoFirma valor={(process.env.NEXT_PUBLIC_ESCRITORIO==="1"?URL_WEB:location.origin)+"/firma-presencial#"+sesion.valor}/>
            </div>
            <div className="space-y-3 text-sm">
              <p><b>1.</b> {delTrabajador ? "En «Firma presencial», el trabajador toca «Escanear solicitud» y apunta a este QR." : "En tu celular, abre «Firma presencial», toca «Escanear solicitud» y apunta a este QR."}</p>
              <p><b>2.</b> Comparen el motivo y las seis cifras en ambas pantallas.{!delTrabajador && " Entrega el celular al trabajador."} El trabajador decide si firma o cancela.</p>
              <p><b>3.</b> Si firma, lee el QR de respuesta con la cámara de la computadora.</p>
              {sesion.decidirResultados && <p>La empresa y los resultados se muestran debajo. Antes de firmar, el trabajador debe poder elegir en el celular si autoriza el envío.</p>}
              {(conjunta || conAnexos || sesion.decidirResultados) && <p>El celular debe mostrar «{motivosFirma[motivo]}». Si no lo reconoce, abre «Firma presencial» con internet y vuelve a escanear.</p>}
              <LectorQR recibir={leer}/>
            </div>
          </div>
          {sesion.decidirResultados && <div className="space-y-3 whitespace-pre-line wrap-anywhere rounded-xl bg-muted p-4 text-base leading-relaxed">{lectura}</div>}
          </> : <>
            <p>Verifica el trazo y el código con el trabajador. Tras confirmar el guardado, usen «Terminar y borrar» en el celular.</p>
            {firma.autorizaResultados!==undefined && <p role="status" data-decision-resultados={firma.autorizaResultados?"si":"no"} className="rounded-xl border p-3 text-sm font-semibold">
              {firma.autorizaResultados
                ? "El trabajador autoriza al médico tratante a enviar únicamente los resultados indicados a la coordinación médica de la empresa."
                : "El trabajador no autoriza el envío de resultados. Puede firmar los documentos igualmente."}
            </p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={firma.imagen} alt="Vista previa de la firma recibida" className="mx-auto h-32 max-w-full rounded-xl border border-slate-200 bg-white object-contain"/>
            <div className="whitespace-pre-line wrap-anywhere text-sm">{lectura}</div>
          </>}
        </>}
        {error&&<p role="alert" className="text-sm text-alerta-texto">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <button type="button" disabled={guardando} className="min-h-11 px-2 text-sm underline" onClick={cerrar}>Cancelar sin firmar</button>
          {(!sesion||firma)&&<button type="button" className="min-h-11 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
            disabled={!listo||guardando} onClick={firma?aplicar:solicitar}>{guardando?"Procesando…":!firma?"Activar firma en celular":paraDocumento?"Colocar firma en el documento":"Guardar en la consulta"}</button>}
        </div>
      </div>}
    </dialog>
  </div>;
}

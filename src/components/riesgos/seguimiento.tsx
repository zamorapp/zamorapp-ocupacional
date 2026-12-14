"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hoyCaracas } from "@/lib/fecha";
import { TIPOS_MEDIDA, type EvaluacionRiesgos } from "@/lib/riesgos-puesto";
import { estadoMedida, indicadorEficacia, type Registro, type Etapa } from "@/lib/seguimiento-riesgos";
import { crearClienteNavegador } from "@/lib/supabase/client";

const etapas = {plan:"Plan de acción", ejecucion:"Ejecución", verificacion:"Verificación de eficacia"};
const respuestas = {eficaz:"Eficaz", parcial:"Parcial", ineficaz:"Ineficaz", inconcluso:"Sin evidencia suficiente"};
const campo = "block w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-base text-foreground";
const fecha = (dia: string) => dia.split("-").reverse().join("/");
type Item = ReturnType<typeof estadoMedida>;

export function SeguimientoRiesgos({ev,demo}:{ev:EvaluacionRiesgos;demo:boolean}) {
  const [registros, guardar] = useState<Registro[]>([]);
  const [estado,cambiar] = useState<"cargando"|"listo"|"error">(demo?"listo":"cargando");
  const [revision, releer] = useState(0);
  const [filtro, filtrar] = useState("Todas");
  const [id, elegir] = useState("");
  const [mensaje, avisar] = useState("");
  const [ocupado, procesar] = useState(false);
  const [hoy, actualizarFecha] = useState(hoyCaracas());
  useEffect(()=>{
    const revisar = ()=>actualizarFecha(hoyCaracas());
    const timer=setInterval(revisar,60000);
    window.addEventListener("focus",revisar);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",revisar);};
  },[]);
  useEffect(()=>{
    if(demo) return;
    const control = new AbortController();
    async function leer() {
      const sb = crearClienteNavegador();
      const todos:Registro[]=[];
      for (;;) {
        const {data,error}=await sb.from("seguimiento_riesgos").select("*")
          .eq("evaluacion_id",ev.id).eq("empresa_id",ev.empresaId)
          .order("fila_id").order("version").range(todos.length,todos.length+199).abortSignal(control.signal);
        if(control.signal.aborted) return;
        if(error || !data) throw Error();
        todos.push(...data as Registro[]);
        if(data.length<200) break;
      }
      guardar(todos); cambiar("listo");
    }
    void leer().catch(()=>{if(!control.signal.aborted)cambiar("error");});
    return ()=>control.abort();
  },[demo,ev.id,ev.empresaId,revision]);
  const items = useMemo(()=>ev.filas.map(f=>estadoMedida(f,registros,hoy)).sort((a,b)=>
    Number(b.vencida)-Number(a.vencida) || Number(a.eficaz)-Number(b.eficaz) ||
    (a.plazo??"9999").localeCompare(b.plazo??"9999") || b.fila.p*b.fila.s-a.fila.p*a.fila.s),[ev.filas,registros,hoy]);
  const indicador = indicadorEficacia(items);
  const visibles = items.filter(i=>filtro==="Todas" || (filtro==="Vencidas" ? i.vencida : i.estado===filtro));
  const item = items.find(i=>i.fila.id===id);
  const repetida = new Set(ev.filas.map(f=>f.id)).size!==ev.filas.length;
  async function registrar(r:Registro) {
    if(ocupado) return;
    avisar(""); procesar(true);
    try {
      if(!demo) {
        const {error,data}=await crearClienteNavegador().from("seguimiento_riesgos").insert(r).select("version").single();
        if(error || data?.version!==r.version) throw Error();
      }
      guardar(prev=>[...prev,r]); filtrar("Todas");
      avisar(demo?"Paso de práctica registrado en esta pantalla.":"Registro guardado en el historial preventivo.");
    } catch {
      avisar("No se confirmó el registro. Comprueba la conexión y actualiza el historial antes de repetirlo. El estudio o la versión podrían haber cambiado.");
    } finally {procesar(false);}
  }
  return <section aria-label="Seguimiento preventivo" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><ClipboardCheck className="shrink-0 text-primary"/>Seguimiento preventivo</h2>
      {!demo && <Button type="button" variant="outline" size="sm" disabled={ocupado || estado==="cargando"} onClick={()=>{
        avisar(""); cambiar("cargando"); releer(v=>v+1);
      }}><RefreshCw/>Actualizar historial</Button>}
    </header>
    <p className="text-sm text-muted-foreground">{demo?"Práctica sin guardado. Los cambios se descartan al salir.":"Registro interno del servicio. Requiere conexión. El informe cerrado se conserva."} Evita identificadores de trabajadores, datos médicos y respuestas individuales.</p>
    {estado==="cargando" ? <p role="status">Consultando las medidas…</p> : estado==="error" || repetida ?
      <p role="alert">{repetida?"Hay identificadores repetidos. Revisa el estudio antes de vincular medidas.":"No se pudo leer el historial. Comprueba la conexión y los permisos. Vuelve a intentar con Actualizar historial."}</p> : <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {["Sin plan","Vencidas","Por verificar","Eficaz"].map(nombre=><button key={nombre} type="button"
          className="rounded-xl border bg-muted/35 px-3 py-3 text-left aria-pressed:border-primary aria-pressed:bg-primary/10"
          disabled={ocupado} aria-pressed={filtro===nombre} onClick={()=>{filtrar(filtro===nombre?"Todas":nombre);elegir("");avisar("");}}>
          <span className="block text-sm">{nombre}</span>
          <strong className="text-2xl tabular-nums">{items.filter(i=>nombre==="Vencidas"?i.vencida:i.estado===nombre).length}</strong>
        </button>)}
      </div>
      <div className="space-y-2 text-sm">
        {indicador.porcentaje===null ? <p>Sin verificaciones vigentes para calcular la eficacia.</p> :
          <><p>Medidas eficaces entre las verificadas en su ciclo actual · {indicador.eficaces} de {indicador.verificados} ({indicador.porcentaje} %)</p>
          <progress className="h-2 w-full accent-primary" aria-label="Eficacia entre las verificadas" value={indicador.eficaces} max={indicador.verificados}/></>}
        <p className="text-muted-foreground">Una medida vencida puede estar pendiente de ejecución, de verificación o de ajuste.</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <label className="min-w-0 text-sm">Estado
          <select className={campo} value={filtro} disabled={ocupado} onChange={e=>{filtrar(e.target.value); elegir("");avisar("");}}>
            {["Todas","Sin plan","Por ejecutar","Por verificar","Requiere ajuste","Eficaz","Vencidas"].map(f=><option key={f}>{f}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm">Hallazgo · {visibles.length} de {items.length}
          <select className={campo} value={id} disabled={ocupado} onChange={e=>{elegir(e.target.value);avisar("");}}>
            <option value="">{visibles.length?"Selecciona un hallazgo":"Sin coincidencias"}</option>
            {visibles.map(i=><option key={i.fila.id} value={i.fila.id}>{i.vencida?"Vencida · ":""}{i.fila.puesto} · {i.fila.agente} · {i.estado}</option>)}
          </select>
        </label>
      </div>
      {mensaje && <p role="status" className="rounded-lg border px-3 py-2 text-sm">{mensaje}</p>}
      {item && <Ficha key={id+"-"+item.version} item={item} ev={ev} hoy={hoy} guardar={registrar} ocupado={ocupado}/>}
    </>}
  </section>;
}

function Ficha({item,ev,hoy,guardar,ocupado}:{item:Item;ev:EvaluacionRiesgos;hoy:string;guardar:(r:Registro)=>Promise<void>;ocupado:boolean}) {
  const {fila,historial,anterior,actual,siguiente,version,eficaz}=item;
  const [etapa,elegirEtapa]=useState<Etapa>(siguiente);
  const [tipo,elegirTipo]=useState(fila.tipoMedida || "");
  const [resultado,valorar]=useState("");
  const [dia, fechar]=useState(hoy);
  const [abrir, iniciar]=useState(!eficaz);
  const plan=etapa==="plan", verificar=etapa==="verificacion";
  const necesitaPlazo=!verificar || resultado!=="eficaz";
  const medida=historial.find(r=>r.etapa==="plan");
  const minimo=[ev.fecha,anterior?.fecha??""].sort().at(-1);
  const texto=(nombre:string,titulo:string,valor="")=><label className="block min-w-0">{titulo}
    <textarea rows={2} className={campo} maxLength={1200} defaultValue={valor} required name={nombre}/>
  </label>;
  return <article className="min-w-0 space-y-3 break-words border-t pt-4 text-sm">
    <h3 className="font-semibold">{fila.puesto} · {fila.agente}</h3>
    <p>{item.estado}{item.plazo?" · "+(item.vencida?"Venció el ":"Plazo ")+fecha(item.plazo):""}
      {item.nivel && " · NTP 330 nivel "+item.nivel}</p>
    {item.cambio && <p role="alert">El hallazgo cambió desde el último registro. Se conserva el historial y hace falta un plan nuevo.</p>}
    {actual && medida && <div className="space-y-1 rounded-xl bg-muted/50 p-3">
      <p><strong>Medida</strong> · {medida.detalle}</p>
      <p><strong>Criterio de eficacia</strong> · {medida.criterio}</p>
      <p><strong>Responsable del último paso</strong> · {actual.responsable}</p>
      {actual.siguiente && <p><strong>Próxima acción</strong> · {actual.siguiente}</p>}
    </div>}
    {!!historial.length && <details>
      <summary className="cursor-pointer py-2 font-medium text-primary">Historial de la medida ({historial.length})</summary>
      <ol className="divide-y">{historial.map(r=><li className="space-y-1 py-3" key={r.version}>
        <p className="font-medium">{fecha(r.fecha)} · {etapas[r.etapa]} · {r.responsable}</p>
        <p>{r.tipo && TIPOS_MEDIDA.find(t=>t.clave===r.tipo)?.nombre+" · "}{r.detalle}</p>
        {r.criterio && <p>Criterio · {r.criterio}</p>}{r.justificacion && <p>Justificación · {r.justificacion}</p>}
        {r.evidencia && <p>Evidencia · {r.evidencia}</p>}{r.participacion && <p>Participación · {r.participacion}</p>}
        {r.resultado && <p>Resultado · {respuestas[r.resultado]}</p>}{r.siguiente && <p>Próxima acción · {r.siguiente}</p>}
        {r.plazo && <p>Plazo · {fecha(r.plazo)}</p>}
      </li>)}</ol>
    </details>}
    {!abrir ? <Button type="button" variant="outline" onClick={()=>iniciar(true)}>Iniciar otro ciclo de control</Button> :
      <form key={etapa} className="space-y-3" onSubmit={e=>{
        e.preventDefault();
        const d=new FormData(e.currentTarget);
        const campo=(k:string)=>String(d.get(k)??"").trim();
        for(const el of Array.from(e.currentTarget.querySelectorAll<HTMLTextAreaElement|HTMLInputElement>("textarea, input"))) {
          el.setCustomValidity(el.required && !el.value.trim() ? "Completa el campo." : el.maxLength>0 && el.value.length>el.maxLength ? "Acorta el texto antes de guardar." : "");
          if(!el.reportValidity()) { el.oninput=()=>el.setCustomValidity(""); return; }
        }
        void guardar({evaluacion_id:ev.id,fila_id:fila.id,origen:fila,version,etapa,fecha:campo("fecha"),
          responsable:campo("responsable"),detalle:campo("detalle"),criterio:campo("criterio"),plazo:campo("plazo")||null,
          evidencia:campo("evidencia"),participacion:campo("participacion"),resultado:campo("resultado") as Registro["resultado"],
          siguiente:campo("siguiente"),tipo:campo("tipo") as Registro["tipo"],justificacion:campo("justificacion")});
      }}>
        <fieldset className="min-w-0 space-y-3" disabled={ocupado}>
          <legend className="text-base font-semibold">{etapas[etapa]}</legend>
          {siguiente==="ejecucion" && <button type="button" className="text-primary underline" onClick={()=>elegirEtapa(plan?"ejecucion":"plan")}>
            {plan?"Volver a la ejecución":"Reformular el plan"}</button>}
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="min-w-0">Fecha del registro de campo<input name="fecha" className={campo} type="date" min={minimo} max={hoy} value={dia} onChange={e=>fechar(e.target.value)} required/></label>
            <label className="min-w-0">{verificar?"Quién verificó":"Responsable de la acción"}<input name="responsable" className={campo} maxLength={140} required/></label>
          </div>
          {plan && <>
            <label className="block">Tipo de control
              <select name="tipo" value={tipo} className={campo} onChange={e=>elegirTipo(e.target.value)} required>
                <option value="">Selecciona el control</option>
                {TIPOS_MEDIDA.map(t=><option key={t.clave} value={t.clave}>{t.nombre}</option>)}
              </select>
            </label>
            {(tipo==="administrativa" || tipo==="epp") && texto("justificacion","¿Qué controles de mayor alcance se consideraron y por qué se elige este?")}
          </>}
          {texto("detalle",plan?"Acción acordada":verificar?"Qué se observó frente al criterio":"Qué se implementó",plan?(actual?.siguiente || (actual?.etapa==="plan"?actual.detalle:fila.medida) || ""):"")}
          {plan ? texto("criterio","Cómo se comprobará la eficacia y qué resultado se espera") :
            texto("evidencia","Evidencia de campo o referencia del acta o medición")}
          {verificar && <>
            {texto("participacion","Qué indicó el personal expuesto o cómo se intentó consultarlo")}
            <label className="block">Resultado
              <select name="resultado" className={campo} value={resultado} onChange={e=>valorar(e.target.value)} required>
                <option value="">Selecciona el resultado</option>
                {Object.entries(respuestas).map(([k,v])=><option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {necesitaPlazo && texto("siguiente","Qué falta corregir o volver a comprobar")}
          </>}
          {necesitaPlazo && <label className="block min-w-0">{plan?"Fecha límite de ejecución":verificar?"Fecha del próximo ajuste":"Fecha límite de verificación"}
            <input type="date" name="plazo" className={campo} min={dia} required/>
          </label>}
          <Button type="submit" disabled={ocupado}><CheckCircle2/>{ocupado?"Guardando…":"Registrar paso"}</Button>
        </fieldset>
      </form>}
  </article>;
}

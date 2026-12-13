"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, ClipboardCheck, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resultadoLaboral } from "@/lib/condicion";
import { hoyCaracas } from "@/lib/fecha";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { todas } from "@/lib/paginar";

type Props = { trabajadorId: string; empresaId: string; demo: boolean };
const nombres = { inicio: "Inicio", revision: "Revisión", reincorporacion: "Reincorporación", cierre: "Cierre verificado" };
type Etapa = keyof typeof nombres;
type Actuacion = {
  version: number; etapa: Etapa; fecha: string; plazo: string | null; proxima_revision: string | null;
  medida: string; evolucion: string; participacion: string; verificacion_medica: boolean;
  consulta_id: string | null; consulta_revision: number | null;
};
type Aptitud = { clasificacion: string; limitaciones: string[] | null };
type Consulta = {
  id: string; fecha: string; revision: number; trabajo: string | null; funciones: string | null;
  restricciones: string | null; aptitudes: Aptitud | Aptitud[] | null;
};
const campos = "version,etapa,fecha,plazo,proxima_revision,medida,evolucion,participacion,verificacion_medica,consulta_id,consulta_revision";
const entrada = "mt-1 block min-h-11 min-w-0 w-full max-w-full rounded-lg border bg-background px-3 py-2 text-base font-normal text-foreground";
const fechaCorta = (dia: string) => dia.split("-").reverse().join("/");

// Vincula una consulta firmada sin copiar diagnósticos ni modificar la aptitud.
function referencia(c: Consulta) {
  const aptitud = Array.isArray(c.aptitudes) ? c.aptitudes[0] : c.aptitudes;
  const resultado = resultadoLaboral({ trabajo: c.trabajo, funciones: c.funciones }, aptitud?.limitaciones, c.restricciones);
  const aviso = resultado === "no_puede_trabajar" ? " · Revisar condición laboral"
    : resultado === "con_limitaciones" || aptitud?.clasificacion === "elegible_con_restricciones" ? " · Con limitaciones" : "";
  return fechaCorta(c.fecha) + " · N.º " + c.id.slice(-8) + " · Rev. " + c.revision + aviso;
}

function ConsultaDeOrigen({ trabajadorId, empresaId, fecha }: Omit<Props, "demo"> & { fecha: string }) {
  const [lista, cambiar] = useState<Consulta[] | null>(null);
  const [elegida, elegir] = useState("");
  const [fallo, error] = useState(false);
  useEffect(() => {
    const abortar = new AbortController();
    async function cargar() {
      try {
        const db = crearClienteNavegador();
        const data = await todas<Consulta>((d,h) => db.from("consultas")
          .select("id,fecha,revision,trabajo:condicion->>trabajo,funciones:condicion->>funciones,restricciones:reubicacion->>restricciones,aptitudes(clasificacion,limitaciones)", {count:"exact"})
          .eq("trabajador_id", trabajadorId).eq("empresa_id", empresaId).eq("estado", "firmada")
          .order("fecha", { ascending: false }).order("hora_inicio", { ascending: false }).order("id")
          .range(d,h).abortSignal(abortar.signal));
        if (!abortar.signal.aborted) cambiar(data);
      } catch { if (!abortar.signal.aborted) error(true); }
    }
    void cargar();
    return () => abortar.abort();
  }, [trabajadorId, empresaId]);
  if (fallo) return <p role="status">No se pudieron consultar las atenciones. Puedes continuar sin vincular una consulta.</p>;
  if (!lista) return <p role="status">Buscando consultas firmadas…</p>;
  if (!lista.length) return null;
  const c = lista.find(x => x.id === elegida);
  return <div className="min-w-0">
    <label>Consulta firmada de referencia (opcional)
      <select className={entrada} value={elegida} onChange={e => elegir(e.target.value)}>
        <option value="">Sin vincular</option>
        {lista.map(x => <option key={x.id} value={x.id} disabled={x.fecha > fecha}>{referencia(x)}</option>)}
      </select>
    </label>
    {c && <>
      <input type="hidden" name="consulta_id" value={c.id}/>
      <input type="hidden" name="consulta_revision" value={c.revision}/>
      <input type="hidden" name="consulta_fecha" value={c.fecha}/>
      <Link className="mt-1 inline-block text-primary underline" target="_blank" rel="noopener noreferrer" href={"/atencion/" + c.id}>Revisar consulta en otra pestaña</Link>
    </>}
  </div>;
}

// Al cambiar de ficha, cuenta de demostración o empresa no se reutilizan el historial ni los borradores.
export function RestriccionesLaborales(props: Props) {
  return <Seguimiento key={props.trabajadorId + ":" + props.empresaId + ":" + String(props.demo)} {...props}/>;
}

function Seguimiento({ trabajadorId, empresaId, demo }: Props) {
  const [lista, cambiar] = useState<Actuacion[] | null>(demo ? [] : null);
  const [revisiones, mostrarRevisiones] = useState<Record<string, number>>({});
  const [lectura, releer] = useState(0);
  const [fallo, error] = useState(false);
  const [limite, ampliar] = useState(5);
  const [paso, editar] = useState<Etapa | null>(null);
  const [fecha, fechar] = useState(hoyCaracas());
  const [aviso, avisar] = useState("");
  const [conflicto, bloquear] = useState(false);
  const [ocupado, guardar] = useState(false);
  const hoy = hoyCaracas();
  const actual = lista?.[0];
  const activo = actual && actual.etapa !== "cierre";
  const cierre = paso === "cierre";

  useEffect(() => {
    if (demo) return;
    const abortar = new AbortController();
    async function cargar() {
      try {
        const sb = crearClienteNavegador();
        const filas: Actuacion[] = [];
        for (;;) {
          let q = sb.from("restricciones_laborales").select(campos)
            .eq("trabajador_id", trabajadorId).eq("empresa_id", empresaId).order("version", { ascending: false }).limit(100);
          if (filas.length) q = q.lt("version", filas[filas.length-1].version);
          const { data, error: e } = await q.abortSignal(abortar.signal);
          if (e || !data) throw Error();
          filas.push(...data as Actuacion[]);
          if (data.length < 100) break;
        }
        if (!abortar.signal.aborted) cambiar(filas);
      } catch { if (!abortar.signal.aborted) error(true); }
    }
    void cargar();
    return () => abortar.abort();
  }, [trabajadorId, empresaId, lectura, demo]);

  // La consulta puede haberse corregido después de la actuación. La referencia histórica se conserva.
  useEffect(() => {
    if (demo || !lista) return;
    const ids = [...new Set(lista.flatMap(f => f.consulta_id ? [f.consulta_id] : []))];
    if (!ids.length) return;
    const abortar = new AbortController();
    async function comprobar() {
      const actuales: Record<string, number> = {};
      const sb = crearClienteNavegador();
      for (let i = 0; i < ids.length; i += 50) {
        const { data } = await sb.from("consultas").select("id,revision")
          .eq("trabajador_id", trabajadorId).eq("empresa_id", empresaId)
          .in("id", ids.slice(i, i + 50)).abortSignal(abortar.signal);
        if (abortar.signal.aborted) return;
        for (const c of data ?? []) actuales[c.id] = c.revision;
      }
      mostrarRevisiones(actuales);
    }
    void comprobar().catch(() => { if (!abortar.signal.aborted) mostrarRevisiones({}); });
    return () => abortar.abort();
  }, [trabajadorId, empresaId, lista, demo]);

  function empezar(etapa: Etapa | null) {
    avisar(""); fechar(hoyCaracas()); editar(etapa);
  }
  function actualizar() {
    empezar(null); bloquear(false); error(false); cambiar(null); mostrarRevisiones({}); releer(x => x + 1);
  }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!paso || !lista || ocupado || conflicto) return;
    const datos = new FormData(e.currentTarget);
    const valor = (campo: string) => String(datos.get(campo) ?? "").trim();
    const fila: Actuacion = {
      version: (actual?.version ?? 0) + 1, etapa: paso, fecha, medida: valor("medida"),
      plazo: valor("plazo") || null, proxima_revision: valor("proxima_revision") || null,
      evolucion: valor("evolucion"), participacion: valor("participacion"), verificacion_medica: datos.has("verificacion_medica"),
      consulta_id: valor("consulta_id") || null, consulta_revision: Number(valor("consulta_revision")) || null,
    };
    if (!fecha || fecha > hoyCaracas() || (actual && fecha < actual.fecha) || valor("consulta_fecha") > fecha)
      return avisar("Revisa la fecha de la actuación, la consulta vinculada y el último registro.");
    if (!fila.evolucion || !fila.participacion || (!cierre && !fila.medida))
      return avisar("Completa los campos de la actuación sin dejar espacios en blanco.");
    if (!cierre && (!fila.plazo || !fila.proxima_revision || fila.proxima_revision < fecha || fila.proxima_revision > fila.plazo))
      return avisar("La próxima revisión debe quedar entre la fecha de actuación y el plazo de la medida.");
    if (cierre && !fila.verificacion_medica) return avisar("Confirma la verificación médica antes de cerrar.");
    guardar(true); avisar("");
    try {
      if (!demo) {
        const { data, error: e } = await crearClienteNavegador().from("restricciones_laborales")
          .insert({ ...fila, empresa_id: empresaId, trabajador_id: trabajadorId }).select("version").single();
        if (e?.code === "40001" || e?.code === "23505") {
          bloquear(true);
          return avisar("Otro registro cambió el historial. Revisa la nueva versión antes de registrar otra actuación.");
        }
        if (e?.code === "23514") return avisar("Verifica la consulta firmada, la etapa y las fechas del seguimiento.");
        if (e?.code === "42501") return avisar("Se requiere conexión y acceso médico a esta empresa.");
        if (e || data?.version !== fila.version) throw Error();
      }
      cambiar([fila, ...lista]); empezar(null); avisar(demo ? "Prueba actualizada solo en esta pantalla." : "Actuación registrada.");
    } catch { avisar("No se confirmó el registro. Comprueba la conexión y revisa el historial antes de repetirlo."); }
    finally { guardar(false); }
  }

  return <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 text-sm text-card-foreground sm:p-5" aria-label="Seguimiento de restricciones laborales">
    <header className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="flex items-start gap-2 text-base font-semibold">
          <ClipboardCheck className="mt-0.5 size-5 shrink-0 text-primary"/> Restricciones y reincorporación
        </h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="size-3.5"/> Solo para médicos de la empresa asignada</p>
      </div>
      {!demo && !paso && (lista || fallo) && <Button type="button" variant="outline" onClick={actualizar}>Actualizar historial</Button>}
    </header>
    {demo && <p className="rounded-lg bg-muted p-2">Demostración. Los cambios se descartan al salir de esta ficha.</p>}
    {fallo ? <p role="alert">No se pudo leer el seguimiento. Comprueba la conexión y los permisos de esta ficha.</p>
      : !lista ? <p role="status">Consultando el seguimiento…</p>
      : <>
        {activo && actual.proxima_revision && actual.plazo ? <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            <CalendarClock className="size-4 shrink-0 text-primary"/>
            {actual.proxima_revision < hoy ? "Revisión vencida" : actual.proxima_revision === hoy ? "Revisión de hoy" : "Próxima revisión"}
            <strong>{fechaCorta(actual.proxima_revision)}</strong>
          </p>
          <p className="whitespace-pre-wrap break-words">{actual.medida}</p>
          <p className="text-xs text-muted-foreground">Plazo de la medida hasta el {fechaCorta(actual.plazo)}. El seguimiento sigue abierto hasta la verificación médica.</p>
        </div> : <p className="text-muted-foreground">{actual ? "Seguimiento cerrado el " + fechaCorta(actual.fecha) + "." : "Sin seguimiento registrado para esta empresa."}</p>}
        {!paso ? <div className="flex flex-wrap gap-2">
          {activo ? <>
            <Button type="button" onClick={() => empezar("revision")}>Registrar revisión</Button>
            <Button type="button" variant="outline" onClick={() => empezar("reincorporacion")}>Registrar reincorporación</Button>
            <Button type="button" variant="outline" onClick={() => empezar("cierre")}>Verificar cierre</Button>
          </> : <Button type="button" onClick={() => empezar("inicio")}>Iniciar seguimiento</Button>}
        </div> :
          <form className="space-y-3 rounded-lg border p-3" autoComplete="off" onSubmit={enviar}>
            <fieldset className="min-w-0 space-y-3" disabled={ocupado || conflicto}>
              <legend className="font-semibold">{cierre ? "Verificación médica para cerrar" : nombres[paso]}</legend>
              <div className="grid grid-cols-1 min-w-0 gap-3 md:grid-cols-2">
                <label className="min-w-0">Fecha de la actuación
                  <input className={entrada} type="date" required min={actual?.fecha} max={hoy} value={fecha} onChange={e => fechar(e.target.value)}/>
                </label>
                {!demo && <ConsultaDeOrigen trabajadorId={trabajadorId} empresaId={empresaId} fecha={fecha}/>}
              </div>
              {!cierre && <>
                <label className="block">Restricción funcional y ajustes acordados
                  <textarea className={entrada} name="medida" required rows={3} maxLength={1200} placeholder="Tareas, condiciones del puesto y adaptaciones que se deben verificar"/>
                </label>
                <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2">
                  <label className="min-w-0">Plazo de la medida
                    <input className={entrada} name="plazo" type="date" min={fecha} required/>
                  </label>
                  <label className="min-w-0">Próxima revisión
                    <input className={entrada} name="proxima_revision" type="date" min={fecha} required/>
                  </label>
                </div>
                <p className="text-xs text-muted-foreground">Programa la revisión a más tardar el día del plazo. Ninguna fecha genera el alta.</p>
              </>}
              <label className="block">{cierre ? "Resultado comprobado y fundamento del cierre" : paso === "inicio" ? "Situación inicial y objetivo" : "Evolución y resultado de los ajustes"}
                <textarea className={entrada} name="evolucion" required rows={2} maxLength={1200}/>
              </label>
              <label className="block">Participación del trabajador
                <textarea className={entrada} name="participacion" required rows={2} maxLength={1200} placeholder="Observaciones y acuerdos o motivo por el que no pudo participar"/>
              </label>
              {cierre && <label className="flex items-start gap-2 rounded-lg border p-3">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0" name="verificacion_medica" required/>
                Como médico, verifiqué la evolución y la compatibilidad de las tareas. Confirmo el cierre del seguimiento. Este registro no emite un alta ni modifica la aptitud.
              </label>}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              {conflicto ? <Button type="button" variant="outline" onClick={actualizar}>Descartar borrador y actualizar</Button>
                : <>
                  <Button type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : cierre ? "Confirmar cierre" : "Guardar actuación"}</Button>
                  <Button type="button" variant="outline" disabled={ocupado} onClick={() => empezar(null)}>Cancelar</Button>
                </>}
            </div>
          </form>}
        {aviso && <p role="status" className="rounded-lg bg-muted p-3">{aviso}</p>}
        {lista.length > 0 && <details className="min-w-0 border-t pt-3">
          <summary className="cursor-pointer font-medium text-primary">Historial de actuaciones ({lista.length})</summary>
          <ol className="divide-y">
            {lista.slice(0, limite).map(f => <li key={f.version} className="space-y-1 break-words py-3">
              <p className="font-medium">{nombres[f.etapa]} · {fechaCorta(f.fecha)} · N.º {f.version}</p>
              {f.medida && <p className="whitespace-pre-wrap">{f.medida}</p>}
              <p className="whitespace-pre-wrap"><strong>Evolución</strong> · {f.evolucion}</p>
              <p className="whitespace-pre-wrap"><strong>Participación</strong> · {f.participacion}</p>
              {f.plazo && f.proxima_revision && <p className="text-xs text-muted-foreground">Revisión prevista el {fechaCorta(f.proxima_revision)} · Plazo hasta el {fechaCorta(f.plazo)}</p>}
              {f.consulta_id && <div className="space-y-1">
                <p>Consulta n.º {f.consulta_id.slice(-8)} · Revisión vinculada {f.consulta_revision}</p>
                <p className="text-xs text-muted-foreground">
                  {revisiones[f.consulta_id] == null ? "La versión actual puede ser distinta de la vinculada."
                    : revisiones[f.consulta_id] !== f.consulta_revision
                      ? "La consulta cambió. La revisión actual es la " + revisiones[f.consulta_id] + "."
                      : "La revisión actual coincide con la vinculada."}
                </p>
                <Link className="text-primary underline" href={"/atencion/" + f.consulta_id}>Abrir versión actual de la consulta</Link>
              </div>}
            </li>)}
          </ol>
          {lista.length > limite && <Button type="button" variant="outline" onClick={() => ampliar(n => n + 5)}>Ver actuaciones anteriores</Button>}
        </details>}
      </>}
  </section>;
}

"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { todas } from "@/lib/paginar";
import { claveRiesgo, GRUPOS, type GrupoRiesgo, type Puesto, type Valoracion } from "@/lib/puestos-tipos";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { empresaId: string; demo: boolean; puestoInicial?: string | null };
type PuestoBase = Pick<Puesto, "id" | "nombre" | "riesgos" | "evaluacion"> & { codigo: string | null };
type Protocolo = {
  puesto_id: string; grupo: GrupoRiesgo; agente: string; revision: number; valoracion: Valoracion | null;
  titulo: string; criterio: string; acciones: string; intervalo_meses: number | null; revisar_en: string; creado_en: string;
};
type Datos = { puestos: PuestoBase[]; protocolos: Protocolo[] };
const columnas = "puesto_id,grupo,agente,revision,valoracion,titulo,criterio,acciones,intervalo_meses,revisar_en,creado_en";
const campo = "mt-1 block w-full min-w-0 rounded-md border bg-background p-2 text-base text-foreground sm:text-sm";
const fecha = (iso: string) => iso.split("-").reverse().join("/");

function ejemplo(id: string): Datos {
  const valoracion = { p: 3, s: 2, control: "Aislamiento parcial" };
  return {
    puestos: [
      { id, codigo: "01", nombre: "Operación de equipos", riesgos: { fisico: ["Ruido", "Calor"] }, evaluacion: { "fisico|Ruido": valoracion } },
      { id: "ejemplo-oficina", codigo: "02", nombre: "Oficina", riesgos: { disergonomico: ["Uso de pantallas"] }, evaluacion: {} },
    ],
    protocolos: [{
      puesto_id: id, grupo: "fisico", agente: "Ruido", revision: 1, valoracion,
      titulo: "Seguimiento del ruido por tarea", criterio: "Revisar los turnos con cambios de equipo o de jornada.",
      acciones: "Contrastar las mediciones con la tarea observada y documentar los controles existentes.",
      intervalo_meses: null, revisar_en: sumarDias(hoyCaracas(), 1), creado_en: hoyCaracas() + "T12:00:00-04:00",
    }],
  };
}

async function cargar(empresaId: string, signal: AbortSignal): Promise<Datos> {
  const sb = crearClienteNavegador();
  const [puestos, protocolos] = await Promise.all([
    todas<PuestoBase>((d,h) => sb.from("puestos").select("id,nombre,codigo,riesgos,evaluacion", { count: "exact" })
      .eq("empresa_id", empresaId).eq("activo", true).order("nombre").order("id").range(d,h).abortSignal(signal)),
    todas<Protocolo>((d,h) => sb.from("protocolos_puesto").select(columnas, { count: "exact" })
      .eq("empresa_id", empresaId).order("puesto_id").order("grupo").order("agente")
      .order("revision", { ascending: false }).range(d,h).abortSignal(signal)),
  ]);
  return { puestos, protocolos };
}

export function ProtocolosPuesto(props: Props) {
  // Al cambiar de empresa se descartan el borrador y los resultados de la sesión anterior.
  return <Panel key={[props.empresaId, props.demo, props.puestoInicial].join("|")} {...props} />;
}

function Panel({ empresaId, demo, puestoInicial }: Props) {
  const [datos, guardarDatos] = useState<Datos | null>(null);
  const [fallo, marcarFallo] = useState(false);
  const [intento, recargar] = useState(0);
  const [id, elegir] = useState(puestoInicial ?? "");
  const [clave, seleccionar] = useState("");
  const [editando, editar] = useState(false);
  const [aviso, avisar] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    const peticion = demo ? Promise.resolve(ejemplo(puestoInicial || "ejemplo-taller")) : cargar(empresaId, ctrl.signal);
    peticion.then(d => { if (!ctrl.signal.aborted) guardarDatos(d); })
      .catch(() => { if (!ctrl.signal.aborted) marcarFallo(true); });
    return () => ctrl.abort();
  }, [empresaId, demo, puestoInicial, intento]);

  function actualizar() {
    marcarFallo(false); guardarDatos(null); avisar(""); recargar(n => n + 1);
  }
  const puesto = datos?.puestos.find(p => p.id === id) ?? (!id ? datos?.puestos[0] : undefined);
  const opciones = GRUPOS.flatMap(([grupo, nombre]) => {
    const agentes = puesto?.riesgos?.[grupo];
    return (Array.isArray(agentes) ? [...new Set(agentes)] : []).filter(a => typeof a === "string" && a.trim())
      .map(agente => ({ grupo, agente, nombre, clave: claveRiesgo(grupo, agente) }));
  });
  const anteriores = datos?.protocolos.filter(p => p.puesto_id === puesto?.id) ?? [];
  const retirados = anteriores.filter(p => !opciones.some(o => o.agente === p.agente && o.grupo === p.grupo));
  const opcion = opciones.find(o => o.clave === clave) ?? opciones[0];
  const versiones = anteriores.filter(p => p.grupo === opcion?.grupo && p.agente === opcion?.agente);
  const actual = versiones[0];
  const matriz = opcion ? puesto?.evaluacion?.[opcion.clave] ?? null : null;
  const cambio = actual && (actual.valoracion?.p !== matriz?.p || actual.valoracion?.s !== matriz?.s || actual.valoracion?.control !== matriz?.control);
  const pendientes = actual && actual.revisar_en <= hoyCaracas();
  const porId = new Map(datos?.puestos.map(p => [p.id,p]));
  const vistos = new Set<string>();
  const porRevisar = (datos?.protocolos ?? []).flatMap(p => {
    const puesto = porId.get(p.puesto_id);
    const clave = claveRiesgo(p.grupo,p.agente);
    const llave = p.puesto_id + "/" + clave;
    if (!puesto || vistos.has(llave)) return [];
    vistos.add(llave);
    const v = puesto.evaluacion?.[clave];
    const retiro = !puesto.riesgos?.[p.grupo]?.includes(p.agente);
    const distinta = p.valoracion?.p !== v?.p || p.valoracion?.s !== v?.s || p.valoracion?.control !== v?.control;
    const motivo = retiro ? "Exposición retirada" : distinta ? "Cambió la valoración" : p.revisar_en <= hoyCaracas() ? "Revisión por fecha" : "";
    return motivo ? [{ puesto, clave, motivo, p, retiro, llave }] : [];
  });

  return <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 text-sm text-card-foreground" aria-label="Protocolos por puesto">
    <header className="space-y-1">
      <h2 className="text-lg font-semibold">Protocolos por puesto y exposición</h2>
      <p className="text-muted-foreground">Define el criterio de vigilancia y sus acciones para el puesto. Omite nombres y datos clínicos. Guardar una revisión no genera citas ni órdenes médicas.</p>
      {demo && <p className="text-primary">Demostración. Los cambios solo duran mientras esta sección esté abierta.</p>}
    </header>
    {fallo ? <p role="alert">No se pudo consultar el historial. Revisa la conexión y tus permisos. <Button type="button" variant="outline" onClick={actualizar}>Reintentar</Button></p>
    : !datos ? <p role="status">Consultando puestos y protocolos…</p>
    : !datos.puestos.length ? <p>Registra primero un puesto activo de la empresa y sus exposiciones.</p>
    : <>
      {porRevisar.length > 0 && <details className="rounded-lg bg-aviso/10 p-3">
        <summary className="cursor-pointer font-semibold text-aviso-texto">Protocolos por revisar ({porRevisar.length})</summary>
        <ul className="mt-2 max-h-56 divide-y overflow-y-auto">
          {porRevisar.map(r => <li key={r.llave}>
            <button type="button" disabled={editando} className="w-full break-words py-2 text-left hover:underline disabled:opacity-60"
              onClick={() => {
                elegir(r.puesto.id); seleccionar(r.retiro ? "" : r.clave);
                avisar(r.retiro ? "La exposición ya no está en la matriz. Consulta el historial de exposiciones retiradas." : "");
              }}>{r.puesto.nombre} · {r.p.agente} · {r.motivo} · {fecha(r.p.revisar_en)}</button>
          </li>)}
        </ul>
      </details>}
      <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0">Puesto
          <select className={campo} value={puesto?.id ?? ""} disabled={editando} onChange={e => { elegir(e.target.value); seleccionar(""); avisar(""); }}>
            {!puesto && <option value="">Elige un puesto activo</option>}
            {datos.puestos.map(p => <option key={p.id} value={p.id}>{p.codigo ? p.codigo + " · " : ""}{p.nombre}</option>)}
          </select>
        </label>
        <label className="min-w-0">Exposición de la matriz
          <select className={campo} disabled={!opcion || editando} value={opcion?.clave ?? ""} onChange={e => { seleccionar(e.target.value); avisar(""); }}>
            {!opcion && <option value="">Sin exposición registrada</option>}
            {opciones.map(o => <option key={o.clave} value={o.clave}>{o.nombre} · {o.agente}</option>)}
          </select>
        </label>
      </div>
      {aviso && <p role="status" className="font-medium text-primary">{aviso}</p>}
      {puesto && !opcion && <p>Completa la matriz de riesgos del puesto y actualiza esta sección.</p>}
      {puesto && opcion && <>
        <div className="rounded-lg bg-muted p-3">
          <p className="break-words font-medium">{opcion.agente} · {actual ? "Revisión " + actual.revision : "Sin protocolo"}</p>
          {matriz?.control && <p className="break-words">Control registrado · {matriz.control}</p>}
          {cambio && <p className="font-medium text-alerta-texto">Cambió la valoración del puesto. Contrasta el protocolo con la matriz actual.</p>}
          {pendientes && <p className="font-medium text-alerta-texto">Corresponde revisar el protocolo.</p>}
        </div>
        {editando ? <Editor actual={actual} empresaId={empresaId} puestoId={puesto.id} exposicion={opcion} matriz={matriz} demo={demo}
          cancelar={() => editar(false)} guardar={nuevo => {
            guardarDatos({ ...datos, protocolos: [nuevo, ...datos.protocolos] });
            editar(false); avisar("Revisión " + nuevo.revision + " guardada" + (demo ? " en la demostración." : "."));
          }}/>
        : <>
          {actual && <Ficha p={actual}/>}
          <Button type="button" onClick={() => { avisar(""); editar(true); }}>{actual ? "Añadir revisión" : "Crear protocolo"}</Button>
        </>}
        {versiones.length > 1 && <details>
          <summary className="cursor-pointer py-2 font-medium">Historial de revisiones anteriores ({versiones.length - 1})</summary>
          {versiones.slice(1).map(v => <Ficha key={v.revision} p={v}/>)}
        </details>}
      </>}
      {retirados.length > 0 && <details>
        <summary className="cursor-pointer py-2">Historial de exposiciones retiradas de la matriz</summary>
        {retirados.map(v => <Ficha key={JSON.stringify([v.grupo,v.agente,v.revision])} p={v}/>)}
      </details>}
      {!demo && !editando && <div><Button type="button" variant="outline" size="sm" onClick={actualizar}>Actualizar datos</Button></div>}
    </>}
  </section>;
}

function Ficha({ p }: { p: Protocolo }) {
  return <article className="space-y-1 break-words border-t py-3">
    <p className="text-xs text-muted-foreground">{p.agente} · Revisión {p.revision} del {fecha(hoyCaracas(p.creado_en))}</p>
    <h3 className="font-semibold">{p.titulo}</h3>
    <p className="whitespace-pre-wrap"><strong>Criterio de inclusión</strong> · {p.criterio}</p>
    <p className="whitespace-pre-wrap"><strong>Acciones</strong> · {p.acciones}</p>
    <p>{p.intervalo_meses ? p.intervalo_meses === 1 ? "Cada mes" : "Cada " + p.intervalo_meses + " meses" : "Sin intervalo fijo"} · Próxima revisión del protocolo el {fecha(p.revisar_en)}</p>
  </article>;
}

function Editor({ actual, empresaId, puestoId, exposicion, matriz, demo, cancelar, guardar }: {
  actual?: Protocolo; empresaId: string; puestoId: string; exposicion: { grupo: GrupoRiesgo; agente: string };
  matriz: Valoracion | null; demo: boolean; cancelar: () => void; guardar: (p: Protocolo) => void;
}) {
  const [titulo, titular] = useState(actual?.titulo ?? "");
  const [criterio, definir] = useState(actual?.criterio ?? "");
  const [acciones, indicar] = useState(actual?.acciones ?? "");
  const [meses, intervalo] = useState(actual?.intervalo_meses?.toString() ?? "");
  const [fechaRevision, revisar] = useState("");
  const [mensaje, avisar] = useState("");
  const [ocupado, esperar] = useState(false);
  async function registrar() {
    if (ocupado) return;
    const n = meses === "" ? null : Number(meses);
    if (!titulo.trim() || !criterio.trim() || !acciones.trim()) return avisar("Completa el título, el criterio y las acciones.");
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 32767)) return avisar("Indica un intervalo en meses enteros positivos o déjalo vacío.");
    if (!fechaRevision || fechaRevision < hoyCaracas()) return avisar("Elige hoy o una fecha posterior para revisar el protocolo.");
    const registro = {
      empresa_id: empresaId, puesto_id: puestoId, grupo: exposicion.grupo, agente: exposicion.agente, valoracion: matriz,
      revision: (actual?.revision ?? 0) + 1, titulo: titulo.trim(), criterio: criterio.trim(), acciones: acciones.trim(),
      intervalo_meses: n, revisar_en: fechaRevision,
    };
    esperar(true); avisar("");
    try {
      if (demo) return guardar({ ...registro, creado_en: hoyCaracas() + "T12:00:00-04:00" });
      const { data, error } = await crearClienteNavegador().from("protocolos_puesto").insert(registro).select(columnas).single();
      if (error || !data) {
        if (error?.code === "23505" || error?.code === "23514") return avisar("La versión o la exposición cambió. Conserva tus cambios, cancela la edición y actualiza los datos.");
        throw Error();
      }
      guardar(data as Protocolo);
    } catch { avisar("No se confirmó el guardado. Revisa la conexión y los permisos. Tu borrador sigue aquí."); }
    finally { esperar(false); }
  }
  return <fieldset disabled={ocupado} className="min-w-0 space-y-3">
    <legend className="font-semibold">{actual ? "Nueva revisión del protocolo" : "Nuevo protocolo"}</legend>
    <label className="block">Título del protocolo<input className={campo} value={titulo} maxLength={160} onChange={e => titular(e.target.value)}/></label>
    <label className="block">Criterio de inclusión por exposición<textarea className={campo} rows={2} value={criterio} maxLength={1200} onChange={e => definir(e.target.value)}/></label>
    <label className="block">Acciones de vigilancia<textarea className={campo} rows={3} value={acciones} maxLength={2000} onChange={e => indicar(e.target.value)}/></label>
    <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2">
      <label className="min-w-0">Intervalo en meses (opcional)<input type="number" className={campo} min={1} step={1} value={meses} onChange={e => intervalo(e.target.value)} placeholder="Sin intervalo fijo"/></label>
      <label className="min-w-0">Próxima revisión del protocolo<input type="date" className={campo} min={hoyCaracas()} value={fechaRevision} onChange={e => revisar(e.target.value)}/></label>
    </div>
    {mensaje && <p role="alert" className="text-alerta-texto">{mensaje}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={registrar}>{ocupado ? "Guardando…" : "Guardar revisión"}</Button>
      <Button type="button" variant="outline" onClick={cancelar}>Cancelar</Button>
    </div>
  </fieldset>;
}

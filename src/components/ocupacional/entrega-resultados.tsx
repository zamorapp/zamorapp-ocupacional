"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, Clock3, FileCheck2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ahora, horaLocalCaracas } from "@/lib/fecha";
import { todas } from "@/lib/paginar";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Consulta = { id: string; fecha: string; revision: number; hora_inicio?: string | null; firmada_en?: string | null };
type Props = { trabajadorId: string; empresaId: string; demo: boolean; consultas: Consulta[] };
const pasos = {
  disponible: "Resultados disponibles",
  envio: "Envío registrado",
  comunicado: "Comunicación confirmada",
};
const canales = {
  interno: "Servicio médico", presencial: "Presencial", telefono: "Llamada",
  videollamada: "Videollamada", portal: "Portal personal", correo: "Correo personal", mensajeria: "Mensaje privado",
};
const soportes = {
  informe_revisado: "Informe revisado", resultado_validado: "Resultado validado", registro_envio: "Registro de salida",
  acuse_firmado: "Acuse firmado", confirmacion_verbal: "Confirmación verbal directa", respuesta_personal: "Respuesta personal del trabajador",
};
type Paso = keyof typeof pasos;
type Canal = keyof typeof canales;
type Soporte = keyof typeof soportes;
type Hecho = { etapa: Paso; ocurrido_en: string; canal: Canal; evidencia: Soporte };
type Fila = Hecho & { consulta_id: string; revision: number };
type Historial = Record<string, Hecho[]>;
const digitales: Canal[] = ["portal", "correo", "mensajeria"];
const opciones: Record<Paso, Canal[]> = {
  disponible: ["interno"], envio: digitales, comunicado: ["presencial", "telefono", "videollamada", ...digitales],
};
const campo = "mt-1 h-10 w-full min-w-0 rounded-md border bg-background px-2 text-sm";
const dia = (fecha: string) => fecha.split("-").reverse().join("/");
const claveConsulta = (c: Consulta) => c.id + "/" + c.revision;
const horaExacta = (ms: number) => horaLocalCaracas(ms) + ":" + String(new Date(ms).getUTCSeconds()).padStart(2, "0");
function etiqueta(c: Consulta) {
  const inicio = c.hora_inicio && Number.isFinite(Date.parse(c.hora_inicio)) ? " " + horaLocalCaracas(c.hora_inicio).slice(11) : "";
  return dia(c.fecha) + inicio + " · Rev. " + c.revision + " · " + c.id.replaceAll("-", "").slice(-8);
}
function momento(fecha: string) {
  const [f, h] = horaLocalCaracas(fecha).split("T");
  return dia(f) + " · " + h;
}

export function EntregaResultados(props: Props) {
  return <Panel key={[props.trabajadorId, props.empresaId, props.demo].join("/")} {...props} />;
}

function Panel({ trabajadorId, empresaId, demo, consultas }: Props) {
  const [elegida, elegir] = useState(() => consultas[0] ? claveConsulta(consultas[0]) : "");
  const [ejemplos, guardar] = useState<Historial>({});
  const [lectura, mostrar] = useState<{ alcance: string; filas: Historial | null } | null>(null);
  const [intento, recargar] = useState(0);
  const [guardando, ocupar] = useState(false);
  const vigentes = consultas.map(claveConsulta).join(",");
  const alcance = intento + ":" + vigentes;
  useEffect(() => {
    if (demo || !vigentes) return;
    const control = new AbortController();
    async function cargar() {
      try {
        const sb = crearClienteNavegador();
        let total: number | null = null;
        // El selector y el resumen comparten una sola lectura. Si una página falta o
        // el total cambia durante la consulta, no se presenta un recuento parcial.
        const filas = await todas<Fila>(async (desde, hasta) => {
          const r = await sb.from("entrega_resultados")
            .select("consulta_id,revision,etapa,ocurrido_en,canal,evidencia", { count: "exact" })
            .eq("empresa_id", empresaId).eq("trabajador_id", trabajadorId)
            .order("consulta_id").order("revision").order("ocurrido_en").order("etapa")
            .range(desde, hasta).abortSignal(control.signal);
          if (r.error || !r.data || r.count == null || (total !== null && total !== r.count)) throw Error();
          total = r.count;
          return r;
        });
        if (control.signal.aborted) return;
        const actual = new Set(vigentes.split(","));
        const porConsulta: Historial = {};
        const unicos = new Set<string>();
        for (const f of filas) {
          const k = f.consulta_id + "/" + f.revision;
          unicos.add(k + "/" + f.etapa);
          if (actual.has(k)) (porConsulta[k] ??= []).push(f);
        }
        if (unicos.size !== total) throw Error();
        mostrar({ alcance, filas: porConsulta });
      } catch {
        if (!control.signal.aborted) mostrar({ alcance, filas: null });
      }
    }
    void cargar();
    return () => control.abort();
  }, [alcance, demo, empresaId, trabajadorId, vigentes]);
  const historial = demo ? ejemplos : lectura?.alcance === alcance ? lectura.filas : undefined;
  const consulta = consultas.find(c => claveConsulta(c) === elegida);
  const clave = consulta ? claveConsulta(consulta) : "";
  const estado = consultas.map(c => {
    const hechos = historial?.[claveConsulta(c)] ?? [];
    return { c, disponible: hechos.some(h => h.etapa === "disponible"), envio: hechos.some(h => h.etapa === "envio"),
      comunicado: hechos.some(h => h.etapa === "comunicado") };
  });
  const pendientes = estado.filter(s => s.disponible && !s.comunicado);
  const sinDisponibilidad = estado.filter(s => !s.disponible).length;
  const comunicadas = estado.filter(s => s.comunicado).length;
  return <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 text-card-foreground">
    <header>
      <h3 className="flex items-center gap-2 font-semibold"><FileCheck2 className="size-5 shrink-0 text-primary" aria-hidden />Entrega de resultados</h3>
      <p className="mt-1 text-sm text-muted-foreground">Seguimiento médico privado. Solo registra hechos ocurridos. No envía mensajes ni documentos.</p>
      {demo && <p className="mt-1 text-xs font-medium text-primary">Demostración · Los cambios duran hasta salir de esta ficha.</p>}
    </header>
    {!consultas.length ? <p className="text-sm">Se necesita una consulta firmada para registrar los resultados.</p> : <>
      {historial === undefined ? <p role="status" className="text-sm">Comprobando las entregas de esta ficha…</p>
        : historial === null ? <p role="alert" className="text-sm text-destructive">No se pudieron verificar todas las entregas. Revisa la conexión y el acceso médico.</p>
        : <div className="space-y-2 rounded-lg bg-muted p-3 text-sm">
          <p role="status" className="font-semibold">Pendientes de comunicación · {pendientes.length}</p>
          <p className="text-muted-foreground">Revisiones firmadas vigentes · {comunicadas} con comunicación confirmada · {sinDisponibilidad} sin disponibilidad registrada</p>
          {pendientes.length > 0 && <label className="block min-w-0">Ir a un resultado pendiente
            <select className={campo} disabled={guardando} onChange={e => elegir(e.target.value)}
              value={pendientes.some(s => claveConsulta(s.c) === clave) ? clave : ""}>
              <option value="" disabled>Selecciona un resultado</option>
              {pendientes.map(({ c, envio }) => <option key={claveConsulta(c)} value={claveConsulta(c)}>
                {etiqueta(c)} · {envio ? "Enviado, sin confirmar" : "Disponible"}
              </option>)}
            </select>
          </label>}
        </div>}
      <label className="block min-w-0 text-sm">Consulta firmada
        <select className={campo} value={clave} disabled={guardando} onChange={e => elegir(e.target.value)}>
          {!consulta && <option value="" disabled>Selecciona la consulta vigente</option>}
          {consultas.map(c => <option key={claveConsulta(c)} value={claveConsulta(c)}>{etiqueta(c)}</option>)}
        </select>
      </label>
      {!consulta && <p role="alert" className="text-sm">Revisa la selección. La consulta o su revisión ya no figura entre las firmadas.</p>}
      {consulta && historial && <Registro key={clave} {...{ trabajadorId, empresaId, demo, consulta, guardando, ocupar }}
        hechos={historial[clave] ?? []} agregar={hecho => {
          if (demo) guardar(prev => ({ ...prev, [clave]: [...(prev[clave] ?? []), hecho] }));
          else recargar(n => n + 1);
        }} />}
      {!demo && historial !== undefined && <Button type="button" variant="ghost" size="sm" disabled={guardando}
        onClick={() => recargar(n => n + 1)}>Actualizar historial</Button>}
    </>}
  </section>;
}

function Registro({ trabajadorId, empresaId, demo, consulta, hechos, agregar, guardando, ocupar }:
  Omit<Props, "consultas"> & { consulta: Consulta; hechos: Hecho[]; agregar: (h: Hecho) => void;
    guardando: boolean; ocupar: (activo: boolean) => void }) {
  const [error, fallo] = useState("");
  const [paso, cambiarPaso] = useState<Paso | null>(null);
  const [canal, elegirCanal] = useState<Canal>("interno");
  const bloqueo = useRef(false);
  const disponibles = hechos?.some(h => h.etapa === "disponible");
  const enviado = hechos?.find(h => h.etapa === "envio");
  const confirmado = hechos?.some(h => h.etapa === "comunicado");
  const horaFirma = Date.parse(consulta.firmada_en ?? "");
  const sinFirma = consulta.revision > 1 && !Number.isFinite(horaFirma);
  const desde = hechos?.length ? horaExacta(Date.parse(hechos[hechos.length - 1].ocurrido_en))
    : consulta.revision > 1 && !sinFirma ? horaExacta(Math.ceil(horaFirma / 1000) * 1000) : consulta.fecha + "T00:00:00";
  const admiteCanal = (c: Canal) => paso !== "comunicado" || !digitales.includes(c) || enviado?.canal === c;
  const pruebas: Soporte[] = paso === "disponible" ? ["informe_revisado", "resultado_validado"]
    : paso === "envio" ? ["registro_envio"] : canal === "presencial" ? ["acuse_firmado", "confirmacion_verbal"]
    : digitales.includes(canal) ? ["respuesta_personal"] : ["confirmacion_verbal"];

  function iniciar(p: Paso | null) {
    cambiarPaso(p);
    fallo("");
    if (p) elegirCanal(opciones[p][0]);
  }

  async function registrar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!paso || bloqueo.current || !hechos || confirmado || hechos.some(h => h.etapa === paso)) return;
    const datos = new FormData(ev.currentTarget);
    const entrada = String(datos.get("hora") ?? "");
    const fecha = entrada.length === 16 ? entrada + ":00" : entrada;
    const evidencia = datos.get("evidencia") as Soporte;
    const personal = datos.has("confirmacion");
    if (!fecha || sinFirma || fecha < desde || fecha > horaExacta(ahora())) return fallo("Revisa la hora de Caracas y el orden de los hechos.");
    if (!admiteCanal(canal)) return fallo("Registra primero el envío por ese canal.");
    if (!pruebas.includes(evidencia) || personal !== (paso === "comunicado")) return fallo("Verifica la evidencia y la confirmación del trabajador.");
    const hecho = { etapa: paso, ocurrido_en: fecha + "-04:00", canal, evidencia };
    bloqueo.current = true;
    ocupar(true);
    fallo("");
    try {
      if (!demo) {
        const { data, error } = await crearClienteNavegador().from("entrega_resultados")
          .insert({ ...hecho, consulta_id: consulta.id, revision: consulta.revision, empresa_id: empresaId,
            trabajador_id: trabajadorId, confirmacion_trabajador: personal })
          .select("etapa").single();
        if (error || !data) {
          fallo(error?.code === "23505" ? "Ya se registró este paso. Actualiza el historial."
            : error?.code === "23514" ? "Revisa la hora, la secuencia y la versión firmada de la consulta."
            : "No se confirmó el registro. Verifica la conexión y la consulta firmada antes de reintentar.");
          return;
        }
      }
      agregar(hecho);
      cambiarPaso(null);
    } catch {
      fallo("No se confirmó el registro. Actualiza el historial antes de reintentar.");
    } finally {
      bloqueo.current = false;
      ocupar(false);
    }
  }

  return <div className="min-w-0 space-y-3 text-sm">
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {hechos && <>
      <p role="status" className="rounded-lg bg-muted px-3 py-2 font-medium">
        {confirmado ? "Confirmado por el trabajador" : enviado ? "Enviado · Falta confirmación personal"
          : disponibles ? "Disponible · Comunicación pendiente" : "Sin disponibilidad registrada"}
      </p>
      {!!hechos.length && <ol className="space-y-3">
        {(["disponible", "envio", "comunicado"] as const).map(p => {
          const h = hechos.find(f => f.etapa === p);
          const Icono = p === "comunicado" ? CircleCheck : p === "envio" ? Mail : Clock3;
          return h && <li key={p} className="flex gap-2">
            <Icono className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div><div className="font-medium">{pasos[p]}</div>
              <p>{momento(h.ocurrido_en)} · Caracas</p>
              <p className="text-muted-foreground">{canales[h.canal]} · {soportes[h.evidencia]}</p></div>
          </li>;
        })}
      </ol>}
      {sinFirma && <p role="alert">Actualiza la ficha para comprobar la hora de firma de esta corrección.</p>}
      {!confirmado && !paso && !sinFirma && <div className="flex flex-wrap gap-2">
        {!disponibles ? <Button type="button" onClick={() => iniciar("disponible")}>Registrar disponibilidad</Button> : <>
          {!enviado && <Button type="button" variant="outline" onClick={() => iniciar("envio")}>Registrar envío</Button>}
          <Button type="button" onClick={() => iniciar("comunicado")}>Confirmar comunicación</Button>
        </>}
      </div>}
      {paso && <form onSubmit={registrar} className="space-y-3 rounded-lg border p-3">
        <p className="font-medium">{paso === "disponible" ? "¿Cuándo estuvieron disponibles los resultados?"
          : paso === "envio" ? "¿Cuándo se realizó el primer envío al trabajador?" : "¿Cuándo confirmó el trabajador la comunicación?"}</p>
        <label className="block min-w-0">Fecha y hora de Caracas
          <input type="datetime-local" name="hora" className={campo} defaultValue={horaExacta(ahora())} required min={desde} step={1} />
        </label>
        {paso !== "disponible" && <label className="block min-w-0">Canal privado
          <select className={campo} value={canal} onChange={e => elegirCanal(e.target.value as Canal)}>
            {opciones[paso].filter(admiteCanal).map(c => <option value={c} key={c}>{canales[c]}</option>)}
          </select>
        </label>}
        <label className="block min-w-0">Evidencia comprobada
          <select key={canal} name="evidencia" className={campo} required defaultValue="">
            <option value="" disabled>Selecciona el soporte</option>
            {pruebas.map(p => <option key={p} value={p}>{soportes[p]}</option>)}
          </select>
        </label>
        {paso === "comunicado" && !enviado && <p className="text-muted-foreground">Para usar una respuesta de portal, correo o mensajería, registra primero el envío por ese canal.</p>}
        {paso === "comunicado" && <label className="flex items-start gap-2">
          <input type="checkbox" name="confirmacion" required className="mt-1 size-4 shrink-0 accent-primary" />
          Verifiqué la identidad del trabajador y confirmé directamente con él que recibió la explicación de sus resultados.
        </label>}
        {paso === "envio" && <p className="text-muted-foreground">El envío y los acuses automáticos dejan la comunicación pendiente.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar registro"}</Button>
          <Button type="button" variant="outline" disabled={guardando} onClick={() => iniciar(null)}>Cancelar</Button>
        </div>
      </form>}
    </>}
  </div>;
}

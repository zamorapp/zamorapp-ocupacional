"use client";

import { CompartirOrden } from "@/components/app/compartir-orden";
import { useActionState, useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, FileText, Loader2, Search, UserPlus, X } from "lucide-react";
import { Aviso, Campo, CampoSelect } from "@/components/app/campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { PacienteEncontrado } from "../atencion/acciones";
import { MasPacientes, useBusquedaPacientes } from "@/components/app/use-busqueda-pacientes";
import { solicitarCita } from "./acciones";
import { normalizarCedula } from "@/lib/importar";
import { celularOrden } from "@/lib/orden-individual";
import { ElegirHora } from "./elegir-hora";
import { codigoEvaluacion } from "@/lib/aptitud-contexto";
import { diasHastaEvaluacion, fechaDeEvaluacion, TOPE_EVALUACION } from "@/lib/proxima-evaluacion";

type Nuevo = { cedula: string; nombres: string; apellidos: string };

// Número de paso: RR. HH. sigue la solicitud en orden (1 a quién, 2 qué día, 3 qué evaluación)
function Paso({ n }: { n: number }) {
  return <span className="mr-1 inline-grid size-5 place-items-center rounded-full bg-primary text-[0.7rem] font-semibold text-primary-foreground">{n}</span>;
}

export function SolicitarCita({ motivos, manana, empresas, empresaActiva }: { motivos: { codigo?: string | null; id: string; nombre: string }[]; manana: string; empresas: { id: string; nombre: string }[]; empresaActiva: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [motivoId, setMotivoId] = useState("");
  const [fechaSolicitud, setFechaSolicitud] = useState(manana);
  const [retorno, setRetorno] = useState("");
  const prevacacional = codigoEvaluacion(motivos.find(m => m.id === motivoId)) === "PREV";
  const retornoInvalido = prevacacional && !!retorno && !diasHastaEvaluacion(fechaSolicitud, retorno);
  // Varios trabajadores con la misma fecha y motivo en una sola solicitud
  const [elegidos, setElegidos] = useState<PacienteEncontrado[]>([]);
  // Trabajadores que aún no están en la nómina: se registran al enviar la solicitud
  const [nuevos, setNuevos] = useState<Nuevo[]>([]);
  const [ficha, setFicha] = useState<Nuevo | null>(null);
  // Varias personas: una orden para todas o una por trabajador (Cesar, 06-nov)
  const [ordenPor, setOrdenPor] = useState<"lote" | "trabajador">("lote");
  const [empresaNuevos, setEmpresaNuevos] = useState(empresaActiva ?? empresas[0]?.id ?? "");
  const [numeros, setNumeros] = useState<Record<string, string>>({});
  const destinatarios = [
    ...elegidos.map((p) => ({ clave: p.id, nombre: p.nombre })),
    ...nuevos.map((n) => ({ clave: normalizarCedula(n.cedula) || n.cedula, nombre: n.nombres + " " + n.apellidos })),
  ];
  const total = elegidos.length + nuevos.length;
  const { resultados, buscando, hayMas, cargarMas, error } = useBusquedaPacientes(texto, undefined, abierto);
  const [estado, accion, enviando] = useActionState(solicitarCita, null);

  useEffect(() => {
    if (estado?.ok) { setAbierto(false); setMotivoId(""); setRetorno(""); setFechaSolicitud(manana); setNumeros({}); setElegidos([]); setNuevos([]); setFicha(null); setTexto(""); }
  }, [estado, manana]);

  const agregar = (p: PacienteEncontrado) => {
    setElegidos((l) => (l.some((x) => x.id === p.id) ? l : [...l, p]));
    setTexto("");
  };
  const pendientes = resultados.filter((p) => !elegidos.some((x) => x.id === p.id));

  return (
    <div className="flex flex-col items-end gap-1">
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button size="lg"><CalendarPlus /> Solicitar cita</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Solicitar cita</DialogTitle>
          <DialogDescription>Para uno o varios trabajadores a la vez. El servicio médico confirma o propone otra hora, y te llega un aviso en cada paso.</DialogDescription>
        </DialogHeader>
        <form action={accion} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="mb-1.5"><Paso n={1} /> ¿A quién? {total > 0 && <span className="font-normal text-muted-foreground">· {total} {total === 1 ? "elegido" : "elegidos"}</span>}</Label>
            {total > 0 && (
              <ul className="mb-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {nuevos.map((n) => (
                  <li key={n.cedula} className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 py-0.5 pl-2.5 pr-1 text-xs">
                    <input type="hidden" name="nuevo" value={JSON.stringify(n)} />
                    {n.nombres} {n.apellidos} <span className="text-muted-foreground">· nuevo</span>
                    <button type="button" aria-label={`Quitar a ${n.nombres}`} onClick={() => setNuevos((l) => l.filter((x) => x.cedula !== n.cedula))} className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3" /></button>
                  </li>
                ))}
                {elegidos.map((p) => (
                  <li key={p.id} className="flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1 text-xs">
                    <input type="hidden" name="trabajador_id" value={p.id} />
                    {p.nombre}
                    <button type="button" aria-label={`Quitar a ${p.nombre}`} onClick={() => setElegidos((l) => l.filter((x) => x.id !== p.id))} className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3" /></button>
                  </li>
                ))}
              </ul>
            )}
            {total === 0 && !ficha && <p className="mb-1.5 text-xs text-muted-foreground">Escribe la cédula o el nombre y tócalo en la lista. Si no aparece, toca «Trabajador nuevo».</p>}
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar trabajador" placeholder={elegidos.length ? "Agregar otro: cédula o nombre" : "Cédula o nombre"} className="h-10 w-full rounded-md border bg-transparent pl-9 pr-9 text-sm" />
              {buscando && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
            </label>
            {texto.trim().length >= 2 && !buscando && !error && !hayMas && resultados.length === 0 && !ficha && (
              <p className="mt-1 text-xs text-muted-foreground">Sin coincidencias. Prueba con la cédula o parte del apellido. <button type="button" className="font-medium text-primary hover:underline" onClick={() => { const d = texto.replace(/\D/g, ""); setFicha({ cedula: d.length >= 5 ? d : "", nombres: d.length >= 5 ? "" : texto.trim(), apellidos: "" }); setTexto(""); }}>Agregarlo como trabajador nuevo</button></p>
            )}
            {!ficha && (
              <button type="button" onClick={() => setFicha({ cedula: "", nombres: "", apellidos: "" })} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><UserPlus className="size-4" /> Trabajador nuevo (no está en la nómina)</button>
            )}
            {ficha && (
              <div className="mt-2 grid grid-cols-1 gap-2 rounded-md border bg-muted/30 p-3 sm:grid-cols-3" onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}>
                <input value={ficha.cedula} onChange={(e) => setFicha({ ...ficha, cedula: e.target.value })} placeholder="Cédula *" aria-label="Cédula del trabajador nuevo" inputMode="numeric" className="h-9 rounded-md border bg-background px-2 text-sm" />
                <input value={ficha.nombres} onChange={(e) => setFicha({ ...ficha, nombres: e.target.value })} placeholder="Nombres *" aria-label="Nombres del trabajador nuevo" className="h-9 rounded-md border bg-background px-2 text-sm" />
                <input value={ficha.apellidos} onChange={(e) => setFicha({ ...ficha, apellidos: e.target.value })} placeholder="Apellidos *" aria-label="Apellidos del trabajador nuevo" className="h-9 rounded-md border bg-background px-2 text-sm" />
                {empresas.length > 1 && (
                  <select value={empresaNuevos} onChange={(e) => setEmpresaNuevos(e.target.value)} aria-label="Empresa del trabajador nuevo" className="h-9 rounded-md border bg-background px-2 text-sm sm:col-span-3">
                    {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                  </select>
                )}
                <div className="flex items-center justify-end gap-2 sm:col-span-3">
                  <span className="mr-auto text-xs text-muted-foreground">Llena los tres datos y toca «Agregar».</span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFicha(null)}>Cancelar</Button>
                  <Button type="button" size="sm" disabled={!normalizarCedula(ficha.cedula) || !ficha.nombres.trim() || !ficha.apellidos.trim()}
                    onClick={() => { setNuevos((l) => (l.some((x) => normalizarCedula(x.cedula) === normalizarCedula(ficha.cedula)) ? l : [...l, { cedula: ficha.cedula.trim(), nombres: ficha.nombres.trim(), apellidos: ficha.apellidos.trim() }])); setFicha(null); }}>
                    Agregar
                  </Button>
                </div>
              </div>
            )}
            {nuevos.length > 0 && <input type="hidden" name="empresa_nuevos" value={empresaNuevos} />}
            {!buscando && !error && !hayMas && resultados.length > 0 && pendientes.length === 0 && (
              <p className="mt-1 text-xs text-muted-foreground">Ya agregaste a todas las personas que coinciden.</p>
            )}
            {(pendientes.length > 0 || hayMas || error || buscando) && (
              <ul className="mt-1 max-h-40 divide-y overflow-y-auto rounded-md border empty:hidden">
                {pendientes.length > 1 && total + pendientes.length <= 200 && (
                  <li><button type="button" onClick={() => { setElegidos((l) => [...l, ...pendientes]); setTexto(""); }} className="w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-muted">Agregar los {pendientes.length} de esta lista</button></li>
                )}
                {pendientes.map((p) => (
                  <li key={p.id}><button type="button" onClick={() => agregar(p)} className="w-full px-3 py-2 text-left text-sm hover:bg-muted">{p.nombre} <span className="text-muted-foreground">· {p.cedula}</span></button></li>
                ))}
                <MasPacientes hayMas={hayMas} buscando={buscando} cargarMas={cargarMas} error={error} />
              </ul>
            )}
          </div>
          {total > 0 && <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">WhatsApp del trabajador (opcional)</legend>
            <p className="text-xs text-muted-foreground">Después de solicitar la cita podrá enviar la orden individual. Este número solo se usará para ese envío.</p>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {destinatarios.map(({ clave, nombre }) => <label key={clave} className="grid gap-1 text-sm">
                {nombre}
                <input type="tel" autoComplete="off" name={"wa_" + clave} value={numeros[clave] || ""} maxLength={25}
                  onChange={(e) => setNumeros({ ...numeros, [clave]: e.target.value })} placeholder="0414-1234567" className="h-10 rounded-md border bg-transparent px-3" />
                {numeros[clave]?.trim() && !celularOrden(numeros[clave]) && <span className="text-xs text-destructive">Revise el número.</span>}
              </label>)}
            </div>
          </fieldset>}
          <ElegirHora alCambiar={({ fecha }) => setFechaSolicitud(fecha)} empresaId={empresaNuevos || empresas[0]?.id || ""} min={manana} etiqueta={<><Paso n={2} /> ¿Qué día y a qué hora?</>} personas={Math.max(total, 1)} />
          <CampoSelect id="motivo_id" etiqueta={<><Paso n={3} /> Tipo de evaluación</>} value={motivoId} onChange={e => { setMotivoId(e.target.value); setRetorno(""); }} className="sm:col-span-2">
            <option value="">No sé / que lo defina el médico</option>
            {motivos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </CampoSelect>
          {prevacacional && (
            <div className="rounded-xl border bg-muted/40 p-3 sm:col-span-2">
              <Campo id="fecha_postvacacional" etiqueta="Fecha propuesta para la evaluación postvacacional" type="date"
                value={retorno} min={fechaDeEvaluacion(fechaSolicitud, "1")} max={TOPE_EVALUACION}
                onChange={e => setRetorno(e.target.value)} />
              <p className="mt-2 text-xs text-muted-foreground">Si ya conoce el día de regreso, indíquelo para todas las personas seleccionadas. El servicio médico revisará la fecha. Esto no reserva otra cita.</p>
              {retornoInvalido && <p className="mt-1 text-sm text-destructive" role="alert">Elija una fecha posterior a la prevacacional.</p>}
            </div>
          )}
          <CampoSelect id="modalidad" etiqueta="Modalidad de atención" defaultValue="presencial" className="sm:col-span-2">
            <option value="presencial">Presencial</option>
            <option value="telemedicina">Telemedicina · sujeta a confirmación del servicio médico</option>
          </CampoSelect>
          <Campo id="nota" etiqueta="Nota (opcional)" className="sm:col-span-2" />
          {total > 1 && (
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">Orden de evaluación</legend>
              <input type="hidden" name="orden_por" value={ordenPor} />
              <div className="grid grid-cols-2 gap-2">
                {([["lote", "Una para todos", `1 orden con los ${total}`], ["trabajador", "Una por trabajador", `${total} órdenes, una hoja cada uno`]] as const).map(([v, t, d]) => (
                  <button key={v} type="button" aria-pressed={ordenPor === v} onClick={() => setOrdenPor(v)}
                    className={`rounded-md border px-3 py-2 text-left text-sm ${ordenPor === v ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted"}`}>
                    <span className="block font-medium">{t}</span><span className="block text-xs text-muted-foreground">{d}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div className="flex items-center gap-2 sm:col-span-2">
            <Aviso resultado={estado && !estado.ok ? estado : null} />
            <Button type="submit" className="ml-auto" disabled={enviando || !total || retornoInvalido}>
              {enviando && <Loader2 className="animate-spin" />} {total > 1 ? `Enviar ${total} solicitudes` : "Enviar solicitud"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    {estado?.ok && <p className="flex items-center gap-1.5 text-sm text-ok-texto"><CheckCircle2 className="size-4 shrink-0" /> {estado.mensaje}</p>}
    {estado?.ok && !!estado.envios?.length && <div className="flex max-h-52 flex-wrap justify-end gap-2 overflow-y-auto">
      {estado.envios.map((e) => <CompartirOrden key={e.cita} cita={e.cita} nombre={e.nombre} telefono={e.telefono} />)}
    </div>}
    {/* La orden de evaluación queda lista al pedir: un toque para verla, imprimirla o guardarla en PDF */}
    {estado?.ok && !!estado.ordenes?.length && (
      <a href={`/imprimir/orden/${estado.ordenes.map((o) => o.id).join(",")}`} className="flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-2.5 py-1 text-sm font-medium text-primary hover:bg-primary/10">
        <FileText className="size-4" /> {estado.ordenes.length === 1 ? `Orden de evaluación Nº ${estado.ordenes[0].numero}` : `${estado.ordenes.length} órdenes de evaluación (Nº ${estado.ordenes[0].numero} a ${estado.ordenes[estado.ordenes.length - 1].numero})`}: ver e imprimir
      </a>
    )}
    </div>
  );
}

"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck2, CalendarDays, CalendarPlus, Loader2, Search, X } from "lucide-react";
import { Aviso, Campo, CampoSelect } from "@/components/app/campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RegistroRapido } from "@/components/app/registro-rapido";
import { MasPacientes, useBusquedaPacientes } from "@/components/app/use-busqueda-pacientes";
import type { PacienteEncontrado } from "./acciones";
import { crearCita, crearCitaEnEmpresa, type ResultadoAlta } from "./citas-acciones";
import { ConfirmacionAgente } from "./confirmacion-agente";

type Props = {
  principal?: boolean;
  puedeRegistrar?: boolean;
  abrirAlEntrar?: boolean;
  empresaFija?: string;
  habilitado: boolean;
  fecha: string;
  motivos: { id: string; nombre: string; grupo: string | null }[];
  empresas: { id: string; nombre: string }[];
  empresaActiva: string | null;
};

export function NuevaCita(props: Props) {
  const { abrirAlEntrar, principal, habilitado } = props;
  const [turno, setTurno] = useState(0);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (abrirAlEntrar && habilitado) {
      setAbierto(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("nueva");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [abrirAlEntrar, habilitado]);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={principal ? "default" : "outline"} disabled={!habilitado}><CalendarPlus /> Agendar</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-sm:gap-3 max-sm:p-4 sm:max-w-lg">
        <ContenidoCita key={turno} {...props} otra={() => setTurno(t => t + 1)} />
      </DialogContent>
    </Dialog>
  );
}

function ContenidoCita({ empresaFija, fecha, motivos, empresas, empresaActiva, puedeRegistrar = true, otra }: Props & { otra: () => void }) {
  const [intento] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""));
  const [texto, setTexto] = useState("");
  const [paciente, setPaciente] = useState<PacienteEncontrado | null>(null);
  const guardar = useMemo(() => empresaFija ? crearCitaEnEmpresa.bind(null, empresaFija) : crearCita, [empresaFija]);
  const [estado, accion, enviando] = useActionState<ResultadoAlta | null, FormData>(guardar, null);
  const [porConfirmar, setPorConfirmar] = useState(false);
  const [llego, setLlego] = useState(false);

  const { resultados, buscando, hayMas, cargarMas, error } = useBusquedaPacientes(texto, empresaFija, !paciente && !estado?.ok);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);

  // El contenido del diálogo se desmonta al cerrarlo. No confundir una búsqueda fallida con un registro nuevo.
  useEffect(() => {
    if (!buscando && !error) setMostrarRegistro(!estado?.ok && !paciente && texto.trim().length >= 2 && resultados.length === 0);
  }, [estado?.ok, paciente, texto, buscando, error, resultados.length]);

  if (estado?.ok) {
    const agenda = `/atencion?dia=${estado.fecha}${estado.citaId ? "#cita-" + estado.citaId : ""}`;
    return (
      <>
        <DialogHeader className="gap-2 pr-5 text-left">
          <CalendarCheck2 className="size-7 text-primary" aria-hidden />
          <DialogTitle className="text-lg leading-snug text-balance sm:text-xl"><span role="status">{estado.mensaje}</span></DialogTitle>
          <DialogDescription>
            {estado.estado === "provisional" ? "Queda pendiente la confirmación de la empresa."
              : estado.estado === "en_espera" ? "La llegada quedó registrada."
                : estado.hora ? "Hora de Venezuela." : "Puedes indicar la hora más adelante en Atención."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Button variant="outline" asChild>
            <DialogClose asChild>
              <Link href={agenda}><CalendarDays /> Ver en agenda</Link>
            </DialogClose>
          </Button>
          {empresaFija && <p className="text-xs text-muted-foreground">Si no ves la cita, elige la empresa en Atención.</p>}
        </div>
        {estado.estado === "agendada" && estado.citaId && estado.vinculo && (
          <ConfirmacionAgente vinculo={estado.vinculo} citaId={estado.citaId} fecha={estado.fecha} hora={estado.hora} />
        )}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={otra}><CalendarPlus /> Nueva cita</Button>
          <DialogClose asChild><Button type="button">Cerrar</Button></DialogClose>
        </div>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Agendar cita</DialogTitle>
        <DialogDescription>O marca «Llegó ahora» para pasarlo directo a la cola de espera.</DialogDescription>
      </DialogHeader>
      {/* El paciente va fuera del formulario de la cita: así el registro rápido (otro formulario) queda justo debajo */}
      <div>
        <Label className="mb-1.5">Paciente *</Label>
        {paciente ? (
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <input type="hidden" name="trabajador_id" value={paciente.id} form="form-cita" />
            <span className="flex-1"><b>{paciente.nombre}</b> · {paciente.cedula} · {paciente.empresa}</span>
            <button type="button" aria-label="Cambiar paciente" onClick={() => setPaciente(null)} className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
          </div>
        ) : (
          <>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar paciente" placeholder="Cédula o nombre" className="h-10 w-full rounded-md border bg-transparent pl-9 pr-9 text-sm" />
              {buscando && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
            </label>
            {(resultados.length > 0 || hayMas || error || buscando) && (
              <ul className="mt-1 max-h-40 divide-y overflow-y-auto rounded-md border empty:hidden">
                {resultados.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPaciente(p)} className="w-full px-3 py-2 text-left text-sm hover:bg-muted">
                      {p.nombre} <span className="text-muted-foreground">· {p.cedula} · {p.empresa}</span>
                    </button>
                  </li>
                ))}
                <MasPacientes hayMas={hayMas} buscando={buscando} cargarMas={cargarMas} error={error} />
              </ul>
            )}
          </>
        )}
      </div>
      {puedeRegistrar && !paciente && mostrarRegistro && resultados.length === 0 && (
        <div className="space-y-2" hidden={!!error} inert={buscando}>
          {!buscando && <p className="text-center text-sm text-muted-foreground">Ningún paciente coincide con «{texto.trim()}».</p>}
          <RegistroRapido texto={texto} empresas={empresas} empresaActiva={empresaActiva} clinico={false} alRegistrar={setPaciente} />
        </div>
      )}
      <form id="form-cita" action={accion} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <input type="hidden" name="intento" value={intento} />
        <Campo id="fecha" etiqueta="Fecha *" type="date" defaultValue={fecha} required />
        <Campo id="hora" etiqueta="Hora" type="time" />
        <CampoSelect id="motivo_id" etiqueta="Motivo" defaultValue="" className="sm:col-span-2">
          <option value="">Sin definir</option>
          {motivos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </CampoSelect>
        <Campo id="observacion" etiqueta="Observación" className="sm:col-span-2" />
        <label className="flex items-start gap-2 rounded-md border px-3 py-2 text-sm sm:col-span-2">
          <input type="checkbox" name="por_confirmar" checked={porConfirmar} onChange={(e) => { setPorConfirmar(e.target.checked); if (e.target.checked) setLlego(false); }} className="mt-0.5 size-4 accent-[var(--primary)]" />
          <span><b className="font-medium">Por confirmar</b><span className="block text-xs text-muted-foreground">Provisional: espera el sí de la empresa (p. ej. el presupuesto). Sale en «Citas por confirmar» del Inicio hasta que la confirmes o la elimines.</span></span>
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="en_espera" checked={llego} onChange={(e) => { setLlego(e.target.checked); if (e.target.checked) setPorConfirmar(false); }} className="size-4 accent-[var(--primary)]" /> Llegó ahora (pasa a la cola de espera)
        </label>
        <div className="flex items-center gap-2 sm:col-span-2">
          <Aviso resultado={estado} />
          <Button type="submit" className="ml-auto" disabled={enviando || !paciente}>{enviando && <Loader2 className="animate-spin" />} Guardar</Button>
        </div>
      </form>
    </>
  );
}

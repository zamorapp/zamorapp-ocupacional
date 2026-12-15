"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Loader2, Search, X } from "lucide-react";
import { Aviso, Campo, CampoSelect } from "@/components/app/campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RegistroRapido } from "@/components/app/registro-rapido";
import { MasPacientes, useBusquedaPacientes } from "@/components/app/use-busqueda-pacientes";
import type { PacienteEncontrado } from "./acciones";
import { crearCita, crearCitaEnEmpresa } from "./citas-acciones";

type Props = {
  principal?: boolean;
  abrirAlEntrar?: boolean;
  empresaFija?: string;
  habilitado: boolean;
  fecha: string;
  motivos: { id: string; nombre: string; grupo: string | null }[];
  empresas: { id: string; nombre: string }[];
  empresaActiva: string | null;
};

export function NuevaCita({ abrirAlEntrar, principal, empresaFija, habilitado, fecha, motivos, empresas, empresaActiva }: Props) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (abrirAlEntrar && habilitado) {
      setAbierto(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("nueva");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [abrirAlEntrar, habilitado]);
  const [texto, setTexto] = useState("");
  const [paciente, setPaciente] = useState<PacienteEncontrado | null>(null);
  const { resultados, buscando, hayMas, cargarMas, error } = useBusquedaPacientes(texto, empresaFija, abierto && !paciente);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);
  const guardar = useMemo(() => empresaFija ? crearCitaEnEmpresa.bind(null, empresaFija) : crearCita, [empresaFija]);
  const [estado, accion, enviando] = useActionState(guardar, null);
  const [porConfirmar, setPorConfirmar] = useState(false);
  const [llego, setLlego] = useState(false);

  // Mantener el borrador mientras se corrige la búsqueda. Un fallo no equivale a cero coincidencias.
  useEffect(() => {
    if (!buscando && !error) setMostrarRegistro(abierto && !paciente && texto.trim().length >= 2 && resultados.length === 0);
  }, [abierto, paciente, texto, buscando, error, resultados.length]);

  useEffect(() => {
    if (estado?.ok) {
      setAbierto(false);
      setPaciente(null);
      setTexto("");
      setPorConfirmar(false);
      setLlego(false);
    }
  }, [estado]);

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={principal ? "default" : "outline"} disabled={!habilitado}><CalendarPlus /> Agendar</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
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
              <button type="button" onClick={() => setPaciente(null)} className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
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
        {!paciente && mostrarRegistro && resultados.length === 0 && (
          <div className="space-y-2" hidden={!!error} inert={buscando}>
            {!buscando && <p className="text-center text-sm text-muted-foreground">Ningún paciente coincide con «{texto.trim()}».</p>}
            <RegistroRapido texto={texto} empresas={empresas} empresaActiva={empresaActiva} clinico={false} alRegistrar={setPaciente} />
          </div>
        )}
        <form id="form-cita" action={accion} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <Aviso resultado={estado && !estado.ok ? estado : null} />
            <Button type="submit" className="ml-auto" disabled={enviando || !paciente}>{enviando && <Loader2 className="animate-spin" />} Guardar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

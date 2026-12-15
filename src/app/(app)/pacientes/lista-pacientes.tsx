"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, FileSpreadsheet, Loader2, PhoneOff, Search, Stethoscope, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { coincidePersona, indicePersona, prepararBusquedaPersona } from "@/lib/busqueda-persona";
import {
  ESTILO_APTITUD,
  ETIQUETA_APTITUD,
  ETIQUETA_ESTADO,
  type EstadoTrabajador,
  type Trabajador,
  edad,
  iniciales,
} from "@/lib/pacientes";
import { cn } from "@/lib/utils";
import { iniciarConsulta } from "../atencion/acciones";

const TODAS = "todas";

type Props = { enfermeria?: readonly string[]; trabajadores: Trabajador[]; busquedaInicial: string; nuevo: React.ReactNode; depurar?: React.ReactNode; clinico?: boolean; importar?: boolean };

export function ListaPacientes({ enfermeria, trabajadores, busquedaInicial, nuevo, depurar, clinico = false, importar = true }: Props) {
  const router = useRouter();
  const destino = (id: string) => {
    if (!enfermeria || enfermeria.includes("historia")) return `/pacientes/${id}`;
    if (enfermeria.includes("registro")) return `/pacientes/${id}/editar`;
    if (enfermeria.includes("signos")) return `/enfermeria?trabajador=${id}#nueva`;
    return "/atencion";
  };
  // En el celular: tarjetas de 25 en 25, con «Atender» para el personal de salud
  const [mostrarMovil, setMostrarMovil] = useState(25);
  const [abriendo, iniciarApertura] = useTransition();
  const [atendiendo, setAtendiendo] = useState<string | null>(null);
  const [errorAtender, setErrorAtender] = useState<string | null>(null);
  const atender = (id: string) => {
    setAtendiendo(id);
    iniciarApertura(async () => {
      const r = await iniciarConsulta(id);
      if (r && !r.ok) setErrorAtender(r.mensaje);
    });
  };
  const [busqueda, setBusqueda] = useState(busquedaInicial);
  const [sinTelefono, setSinTelefono] = useState(false);
  const [empresa, setEmpresa] = useState(TODAS);
  const [estado, setEstado] = useState<EstadoTrabajador | typeof TODAS>(TODAS);
  // Con miles de trabajadores se muestran por tandas para que la búsqueda sea instantánea
  const [mostrar, setMostrar] = useState(100);

  const empresas = useMemo(() => [...new Set(trabajadores.map((t) => t.empresa))].sort(), [trabajadores]);
  const inactivos = useMemo(() => trabajadores.filter((t) => t.estado === "inactivo").length, [trabajadores]);

  // Preparar una vez por nómina. Las coincidencias por cargo o historia van después de las de nombre y cédula.
  const indices = useMemo(() => trabajadores.map((t) => {
    const identidad = indicePersona(t.nombres, t.apellidos, t.cedula);
    return { trabajador: t, identidad, completo: identidad + " " + indicePersona(t.cargo, t.historia) };
  }), [trabajadores]);
  const filtrados = useMemo(() => {
    const consulta = prepararBusquedaPersona(busqueda);
    const personas: Trabajador[] = [];
    const otros: Trabajador[] = [];
    for (const { trabajador: t, identidad, completo } of indices) {
      if (empresa !== TODAS && t.empresa !== empresa) continue;
      if (estado === TODAS ? t.estado === "inactivo" : t.estado !== estado) continue;
      if (sinTelefono && t.telefono?.trim()) continue;
      if (coincidePersona(identidad, consulta)) personas.push(t);
      else if (coincidePersona(completo, consulta)) otros.push(t);
    }
    return personas.concat(otros);
  }, [indices, busqueda, empresa, estado, sinTelefono]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Pacientes</h1>
          <p className="text-muted-foreground">
            {trabajadores.length - inactivos} trabajadores en el expediente
            {inactivos > 0 && <button type="button" className="ml-1 underline-offset-2 hover:underline" onClick={() => { setEstado("inactivo"); setMostrar(100); setMostrarMovil(25); }}>· {inactivos} inactivos</button>}
          </p>
        </div>
        {/* Principal («Nuevo paciente») a la derecha en PC y primero en el celular */}
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {depurar}
          {importar && (
            <Button variant="outline" asChild>
              <Link href="/pacientes/importar"><FileSpreadsheet /> {clinico ? "Actualizar nómina" : "Importar Excel"}</Link>
            </Button>
          )}
          <div className="max-sm:order-first max-sm:basis-full max-sm:[&_a]:w-full max-sm:[&_button]:w-full">{nuevo}</div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={busqueda}
            onChange={(e) => { setBusqueda(e.target.value); setMostrar(100); setMostrarMovil(25); }}
            aria-label="Buscar por cédula, nombre, apellido, cargo o número de historia"
            placeholder="Cédula, nombre, cargo o nº de historia"
            className="h-11 w-full rounded-lg border bg-card pl-9 pr-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <Select value={empresa} onValueChange={(v) => { setEmpresa(v); setMostrar(100); setMostrarMovil(25); }}>
          <SelectTrigger aria-label="Empresa" className="h-11! w-full bg-card sm:w-64"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas las empresas</SelectItem>
            {empresas.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={estado} onValueChange={(v) => { setEstado(v as EstadoTrabajador | typeof TODAS); setMostrar(100); setMostrarMovil(25); }}>
          <SelectTrigger aria-label="Estado" className="h-11! w-full bg-card sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todos (sin inactivos)</SelectItem>
            {Object.entries(ETIQUETA_ESTADO).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="button" variant={sinTelefono ? "secondary" : "outline"} aria-pressed={sinTelefono}
          className="h-11" onClick={() => { setSinTelefono((v) => !v); setMostrar(100); setMostrarMovil(25); }}>
          <PhoneOff /> Sin teléfono
        </Button>
      </div>

      {busqueda.trim() && (
        <p role="status" className="text-sm text-muted-foreground">
          {filtrados.length === 1 ? "1 coincidencia" : `${filtrados.length} coincidencias`}
          {filtrados.length > mostrarMovil && <span className="sm:hidden"> · Mostrando {mostrarMovil}</span>}
          {filtrados.length > mostrar && <span className="hidden sm:inline"> · Mostrando {mostrar}</span>}
        </p>
      )}
      <Card className="overflow-hidden py-0">
        {filtrados.length === 0 ? (
          <div className="grid place-items-center gap-2 py-16 text-center text-muted-foreground">
            <Users className="size-8" />
            {trabajadores.length === 0
              ? (importar ? "Aún no hay pacientes. Regístralos uno a uno o importa la nómina desde Excel." : "Aún no hay pacientes.")
              : "Ningún trabajador coincide con la búsqueda."}
          </div>
        ) : (
          <>
          {errorAtender && <p className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive sm:hidden">{errorAtender}</p>}
          <ul className="divide-y sm:hidden">
            {filtrados.slice(0, mostrarMovil).map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                <Link href={destino(t.id)} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar className="size-10">
                    <AvatarFallback className="bg-primary/10 text-sm font-medium text-primary">{iniciales(t)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium leading-tight">{t.nombres} {t.apellidos}</div>
                    <div className="truncate text-xs text-muted-foreground"><span className="font-mono">{t.cedula}</span> · {t.empresa}</div>
                    <div className="mt-1">
                      {t.aptitud ? (
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", ESTILO_APTITUD[t.aptitud])}>{ETIQUETA_APTITUD[t.aptitud]}</span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Sin evaluar</span>
                      )}
                    </div>
                  </div>
                </Link>
                {enfermeria?.includes("signos") ? (
                  <Button asChild size="sm" variant="outline"><Link href={`/enfermeria?trabajador=${t.id}#nueva`}>Signos</Link></Button>
                ) : clinico ? (
                  <Button size="sm" variant="outline" className="shrink-0 text-primary" disabled={abriendo} onClick={() => atender(t.id)} aria-label={`Atender a ${t.nombres} ${t.apellidos}`}>
                    {abriendo && atendiendo === t.id ? <Loader2 className="animate-spin" /> : <Stethoscope />} Atender
                  </Button>
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                )}
              </li>
            ))}
            {filtrados.length > mostrarMovil && (
              <li className="px-4 py-3">
                <Button variant="outline" className="w-full" onClick={() => setMostrarMovil((m) => m + 25)}>
                  Ver {Math.min(25, filtrados.length - mostrarMovil)} más ({filtrados.length - mostrarMovil} restantes)
                </Button>
              </li>
            )}
          </ul>
          <Table className="hidden sm:table">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-5">Trabajador</TableHead>
                <TableHead className="hidden md:table-cell">Empresa · Cargo</TableHead>
                <TableHead className="hidden lg:table-cell">Edad</TableHead>
                <TableHead>Aptitud</TableHead>
                <TableHead className="hidden sm:table-cell pr-5">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.slice(0, mostrar).map((t) => (
                <TableRow key={t.id} className="cursor-pointer" onClick={() => router.push(destino(t.id))}>
                  <TableCell className="py-3 pl-5">
                    <Link href={destino(t.id)} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                      <Avatar className="size-9">
                        <AvatarFallback className="bg-primary/10 text-sm font-medium text-primary">{iniciales(t)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{t.nombres} {t.apellidos}</div>
                        <div className="font-mono text-xs text-muted-foreground">{t.cedula}</div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden max-w-56 md:table-cell">
                    <div className="truncate">{t.empresa}</div>
                    <div className="truncate text-xs text-muted-foreground">{t.cargo}</div>
                  </TableCell>
                  <TableCell className="hidden tabular-nums lg:table-cell">{edad(t.fechaNacimiento) ?? "—"}</TableCell>
                  <TableCell>
                    {t.aptitud ? (
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTILO_APTITUD[t.aptitud])}>
                        {ETIQUETA_APTITUD[t.aptitud]}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sin evaluar</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden pr-5 text-sm text-muted-foreground sm:table-cell">{ETIQUETA_ESTADO[t.estado]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </>
        )}
        {filtrados.length > mostrar && (
          <div className="hidden sm:flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
            <span>Mostrando {mostrar} de {filtrados.length}. Escribe en el buscador para encontrar a alguien al instante.</span>
            <Button variant="outline" size="sm" onClick={() => setMostrar((m) => m + 200)}>Mostrar más</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

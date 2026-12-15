"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPlus, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RegistroRapido } from "@/components/app/registro-rapido";
import { MasPacientes, useBusquedaPacientes } from "@/components/app/use-busqueda-pacientes";
import { iniciarConsulta } from "./acciones";

type Props = { secundaria?: boolean; habilitado: boolean; empresas: { id: string; nombre: string }[]; empresaActiva: string | null };

// Si el paciente no está registrado, se registra aquí mismo y se abre su consulta (sin pasar por Pacientes)
export function NuevaConsulta({ secundaria, habilitado, empresas, empresaActiva }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const { resultados, buscando, hayMas, cargarMas, error: errorBusqueda } = useBusquedaPacientes(texto, undefined, abierto);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);
  const [abriendo, iniciarApertura] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Mantener el borrador mientras se corrige la búsqueda. Un fallo no equivale a cero coincidencias.
  useEffect(() => {
    if (!buscando && !errorBusqueda) setMostrarRegistro(abierto && texto.trim().length >= 2 && resultados.length === 0);
  }, [abierto, texto, buscando, errorBusqueda, resultados.length]);

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={secundaria ? "outline" : "default"} disabled={!habilitado}><ClipboardPlus /> Nueva consulta</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva consulta</DialogTitle>
          <DialogDescription>Busca por cédula o por partes del nombre y del apellido en cualquier orden. Si es nuevo, lo registras aquí mismo.</DialogDescription>
        </DialogHeader>
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Buscar paciente"
            placeholder="Cédula o nombre"
            className="h-11 w-full rounded-lg border bg-card pl-9 pr-9 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {buscando && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </label>
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border empty:hidden">
          {resultados.map((p) => (
            <li key={p.id}>
              <button
                disabled={abriendo}
                onClick={() =>
                  iniciarApertura(async () => {
                    setError(null);
                    const r = await iniciarConsulta(p.id);
                    if (r && !r.ok) setError(r.mensaje);
                  })
                }
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted/60 disabled:opacity-50"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.nombre}</div>
                  <div className="truncate text-xs text-muted-foreground">{p.cedula} · {p.empresa}</div>
                </div>
                {abriendo ? <Loader2 className="size-4 animate-spin" /> : <ClipboardPlus className="size-4 text-primary" />}
              </button>
            </li>
          ))}
          <MasPacientes hayMas={hayMas} buscando={buscando} cargarMas={cargarMas} error={errorBusqueda} />
        </ul>
        {mostrarRegistro && resultados.length === 0 && (
          <div className="space-y-2" hidden={!!errorBusqueda} inert={buscando}>
            {!buscando && <p className="text-center text-sm text-muted-foreground">Ningún paciente coincide con «{texto.trim()}».</p>}
            <RegistroRapido texto={texto} empresas={empresas} empresaActiva={empresaActiva} clinico alListo={(href) => href && router.push(href)} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

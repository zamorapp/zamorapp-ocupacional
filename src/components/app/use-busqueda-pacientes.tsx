"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { filtroPersona } from "@/lib/busqueda-persona";
import { buscarPacientes, type PacienteEncontrado } from "@/app/(app)/atencion/acciones";

type Estado = { resultados: PacienteEncontrado[]; buscando: boolean; hayMas: boolean; error: boolean | "entrada" };
const vacio: Estado = { resultados: [], buscando: false, hayMas: false, error: false };
const esperando = { ...vacio, buscando: true };

export function useBusquedaPacientes(texto: string, empresaId?: string, habilitada = true) {
  const q = texto.trim();
  // La identidad distingue incluso volver a escribir la misma consulta tras
  // cerrar un diálogo. Nunca se puede seleccionar una fila de otra búsqueda.
  const consulta = useMemo(() => habilitada && q.length >= 2 ? { q, empresaId, valida: !!filtroPersona(q) } : null, [q, empresaId, habilitada]);
  const [estado, setEstado] = useState<(Estado & { consulta: typeof consulta }) | null>(null);
  const siguiente = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!consulta?.valida) return;
    let vigente = true;
    let enCurso = false;
    let pagina = 0;
    const filas = new Map<string, PacienteEncontrado>();
    async function cargar() {
      if (!vigente || enCurso || !consulta) return;
      enCurso = true;
      const mostrar = (cambios: Partial<Estado>) => setEstado({
        ...vacio, consulta, resultados: [...filas.values()], ...cambios,
      });
      mostrar({ buscando: true, hayMas: pagina > 0 });
      try {
        const respuesta = await buscarPacientes(consulta.q, consulta.empresaId, pagina);
        if (!vigente) return;
        // Priorizar activos dentro de la nueva página. Las filas ya visibles
        // no cambian de sitio mientras se recorre la lista con las flechas.
        const lote = respuesta.resultados.slice().sort((a, b) =>
          Number(!!(a.inactiva || a.inactivo)) - Number(!!(b.inactiva || b.inactivo)));
        for (const p of lote) filas.set(p.id, p);
        pagina++;
        mostrar({ hayMas: respuesta.hayMas });
      } catch {
        if (vigente) mostrar({ error: true });
      } finally {
        enCurso = false;
      }
    }
    siguiente.current = cargar;
    const t = setTimeout(cargar, 250);
    return () => {
      vigente = false;
      siguiente.current = null;
      clearTimeout(t);
    };
  }, [consulta]);

  const visible: Estado = !consulta ? vacio : !consulta.valida ? { ...vacio, error: "entrada" } : estado?.consulta === consulta ? estado : esperando;
  return { ...visible, cargarMas: () => siguiente.current?.() };
}

export function MasPacientes({ hayMas, buscando, cargarMas, error }: Omit<Estado, "resultados"> & { cargarMas: () => void }) {
  if (!hayMas && !error) return null;
  if (error === "entrada") return <li className="px-3 py-2 text-sm text-muted-foreground" role="status">Prueba con parte del nombre o al menos cuatro cifras de la cédula.</li>;
  return (
    <li className="border-t">
      <button type="button" disabled={buscando} onClick={cargarMas}
        className="w-full rounded-md px-3 py-3 text-sm font-medium text-primary hover:bg-accent focus-visible:underline disabled:opacity-60">
        {error ? "No se pudo buscar. Reintentar" : buscando ? "Buscando…" : "Ver más coincidencias"}
      </button>
    </li>
  );
}

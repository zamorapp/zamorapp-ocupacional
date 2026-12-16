"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Item } from "@/lib/listas";
import { buscarDiagnosticosLocales, buscarMedicinasLocales, cargarCieLocal, indiceMedicinas, indicePropio } from "@/lib/indice-catalogos";
import { agregarAlCatalogo, buscarDiagnosticos, type DiagnosticoEncontrado } from "../acciones";
import { BuscadorCatalogo, type Opcion } from "./buscador-catalogo";
import { indicacionPreestablecida } from "./perfiles";

type Props = {
  catalogo: ReturnType<typeof useCatalogoDiagnosticos>;
  cie10: string;
  descripcion: string;
  onElegir: (d: { cie10: string; descripcion: string }) => void;
  onEscribir: (descripcion: string) => void;
  autoFocus?: boolean;
};

const GRUPOS_DX = ["Mis diagnósticos", "Más usados", "CIE-10"];
// Ampliar con el historial no desplaza una opción local ya enfocada.
const GRUPOS_LOCALES = [GRUPOS_DX[0], GRUPOS_DX[2], GRUPOS_DX[1]];

const opcionesDx = (filas: DiagnosticoEncontrado[]): Opcion[] => filas.map((r, i) => ({
  clave: `${r.usos}-${i}-${r.cie10}-${r.descripcion}`,
  codigo: r.cie10,
  nombre: r.descripcion,
  usos: r.usos,
  grupo: r.usos >= 900000 ? GRUPOS_DX[0] : r.usos > 0 ? GRUPOS_DX[1] : GRUPOS_DX[2],
}));

async function masUsados(texto: string) {
  return opcionesDx((await buscarDiagnosticos(texto)).filter(d => d.usos > 0 && d.usos < 900000));
}

type EntradaNueva = Pick<Item, "id" | "nombre" | "codigo">;

// Una carga por editor. El índice de la organización se descarta al salir de la consulta.
export function useCatalogoDiagnosticos(items: Item[] | undefined) {
  const [nuevos, setNuevos] = useState<EntradaNueva[]>([]);
  const local = process.env.NEXT_PUBLIC_ESCRITORIO === "1" && !!items;
  useEffect(() => {
    if (local) void cargarCieLocal().catch(() => {}); // Se reintenta al buscar.
  }, [local]);
  const propios = useMemo(() => {
    const ids = new Set(nuevos.map(d => d.id));
    return indicePropio([...nuevos.map(d => ({ ...d, activo: true })), ...(items ?? []).filter(d => !ids.has(d.id))]);
  }, [items, nuevos]);
  const buscar = useCallback(async (texto: string) => {
    if (!local) return opcionesDx(await buscarDiagnosticos(texto));
    const cie = await cargarCieLocal();
    return opcionesDx(buscarDiagnosticosLocales(propios, cie, texto));
  }, [local, propios]);
  const agregar = (it: EntradaNueva) => setNuevos(anteriores => [it, ...anteriores.filter(i => i.id !== it.id)]);
  return { buscar, agregar, local };
}

export function BuscadorDiagnostico({ catalogo, cie10, descripcion, onElegir, onEscribir, autoFocus }: Props) {

  return (
    <BuscadorCatalogo
      valor={descripcion}
      codigo={cie10}
      conCodigo
      autoFocus={autoFocus}
      placeholder="Escribe el diagnóstico o el código…"
      grupos={catalogo.local ? GRUPOS_LOCALES : GRUPOS_DX}
      buscar={catalogo.buscar}
      local={catalogo.local}
      conHistorial={catalogo.local ? masUsados : undefined}
      onEscribir={onEscribir}
      onElegir={(o) => onElegir({ cie10: o.codigo, descripcion: o.nombre })}
      agregarA="mis diagnósticos"
      proponerCodigo
      onAgregar={async (nombre, codigo) => {
        const r = await agregarAlCatalogo("diagnostico", nombre, codigo);
        if (!r.ok || !r.item) return r.mensaje;
        if (catalogo.local) catalogo.agregar(r.item);
        onElegir({ cie10: r.item.codigo ?? "", descripcion: r.item.nombre });
        return null;
      }}
    />
  );
}

const GRUPOS_MED = ["Mis medicinas", "Vademécum"];

export function useCatalogoMedicinas(medicinas: Item[]) {
  return useMemo(() => indiceMedicinas(medicinas, indicacionPreestablecida), [medicinas]);
}

// Medicinas: filtra en memoria la lista ya cargada (rápido en una PC modesta y sin internet).
// También encuentra por nombre venezolano (acetaminofén, diclofenac) y por marca («marcas: Atamel» en el vademécum).
export function BuscadorMedicina({ valor, medicinas, indice, onElegir, onEscribir, onAgregada }: {
  valor: string;
  medicinas: Item[];
  indice: ReturnType<typeof indiceMedicinas>;
  onElegir: (it: Item) => void;
  onEscribir: (texto: string) => void;
  onAgregada: (it: Item) => void;
}) {
  const buscar = useCallback((texto: string): Opcion[] =>
    buscarMedicinasLocales(indice, texto).map(m => ({
      clave: m.id, codigo: "", nombre: m.nombre, detalle: m.detalle, grupo: m.propia ? GRUPOS_MED[0] : GRUPOS_MED[1],
    })), [indice]);

  return (
    <BuscadorCatalogo
      valor={valor}
      placeholder="Principio activo (DCI)"
      grupos={GRUPOS_MED}
      local
      buscar={buscar}
      onEscribir={onEscribir}
      onElegir={(o) => {
        const it = medicinas.find((m) => m.id === o.clave);
        if (it) onElegir(it);
      }}
      agregarA="mis medicinas"
      onAgregar={async (nombre) => {
        const r = await agregarAlCatalogo("medicina", nombre);
        if (!r.ok || !r.item) return r.mensaje;
        const it: Item = { id: r.item.id, codigo: r.item.codigo, nombre: r.item.nombre, grupo: null, texto: r.item.texto, orden: 0, activo: true, datos: { propio: true } };
        onAgregada(it);
        onElegir(it);
        return null;
      }}
    />
  );
}

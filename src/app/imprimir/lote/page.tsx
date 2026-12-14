import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faltantesRecipe, obtenerDocumento, type DatosDocumento } from "@/lib/documentos";
import { MAX_LOTE, NOMBRE_DOCUMENTO } from "@/lib/envios-tipos";
import { DOCUMENTOS_SELECCION, leerMascaras, LIMITE_SELECCION, mascaraDe, type DocSeleccion } from "@/lib/impresion-seleccion";
import { tieneTratamiento } from "@/lib/recipe";
import { obtenerSesion } from "@/lib/sesion";
import { obtenerDocumentoColaborador } from "@/lib/documento-colaborador";
import { crearClienteServidor } from "@/lib/supabase/server";
import { BarraImpresion } from "../barra";
import { Constancia, ConstanciaAtencion, Informe, InformeLibre, Orden, Recipe, RecomendacionesLaborales, Referencia, Reposo, Reubicacion } from "../documentos";
import { SeleccionLote } from "./seleccion";

export const metadata: Metadata = { title: "Documentos por lote" };
export const dynamic = "force-dynamic";

const BLOQUE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DOCS = ["constancia", "atencion", "consulta", "referencia", "recipe"] as const;
type Doc = (typeof DOCS)[number];

// Cada documento sale solo de las consultas que lo tienen (sin hojas vacías)
const tiene: Record<DocSeleccion, (d: DatosDocumento) => boolean> = {
  constancia: (d) => Boolean(d.datos.aptitud.clasificacion),
  atencion: () => true,
  consulta: () => true,
  "informe-trabajador": () => true,
  referencia: (d) => d.datos.interconsultas.some((x) => x.especialidad.trim()),
  recipe: (d) => tieneTratamiento(d.datos) && !faltantesRecipe(d).length,
  reposo: (d) => d.datos.reposo.activo,
  orden: (d) => d.datos.paraclinicos.length > 0,
  reubicacion: (d) => d.datos.reubicacion.activa,
  "recomendaciones-laborales": (d) => Boolean(d.datos.recomendacionesTrabajador || d.datos.aptitud.limitaciones.length || d.datos.reubicacion.restricciones),
  libre: (d) => Boolean(d.datos.informeLibre.cuerpo.trim()),
};
const hoja = (doc: DocSeleccion, d: DatosDocumento & { clave: string }) => {
  const k = `${doc}-${d.clave}`;
  if (doc === "constancia") return <Constancia key={k} d={d} soloOriginal />;
  if (doc === "atencion") return <ConstanciaAtencion key={k} d={d} />;
  if (doc === "referencia") return <Referencia key={k} d={d} />;
  if (doc === "recipe") return <Recipe key={k} d={d} />;
  if (doc === "reposo") return <Reposo key={k} d={d} />;
  if (doc === "orden") return <Orden key={k} d={d} />;
  if (doc === "reubicacion") return <Reubicacion key={k} d={d} />;
  if (doc === "recomendaciones-laborales") return <RecomendacionesLaborales key={k} d={d} />;
  if (doc === "libre") return <InformeLibre key={k} d={d} />;
  if (doc === "informe-trabajador") return <Informe key={k} d={d} variante="trabajador" identificar={false} />;
  // Varias consultas en un documento: sin la línea de identificación de la hoja 2 (iría el nombre de una en todas)
  return <Informe key={k} d={d} identificar={false} />;
};

// Varias consultas en un solo documento, una por hoja y agrupadas por documento (?doc=constancia,atencion): lo usa
// el envío a la empresa para generar el PDF en el servidor y también se puede abrir para imprimir el lote.
// La RLS decide qué consultas salen.
export default async function Lote({ searchParams }: { searchParams: Promise<{ ids?: string; doc?: string; seleccionar?: string; sel?: string; impreso?: string; marcados?: string }> }) {
  const { ids = "", doc = "", seleccionar, sel, impreso, marcados } = await searchParams;
  const elegir = seleccionar === "1";
  const docs = [...new Set(doc.split(","))].filter((x): x is Doc => (DOCS as readonly string[]).includes(x));
  if (!docs.length && !elegir) notFound();
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.clinico) notFound();
  const lista = [...new Set(ids.split(",").filter((x) => UUID.test(x)))].slice(0, elegir ? LIMITE_SELECCION : MAX_LOTE);
  // En bloques de 20: pedir los 150 a la vez abría cientos de conexiones simultáneas a la base (plan gratis)
  const leidos: { id: string; d: Awaited<ReturnType<typeof obtenerDocumento>> }[] = [];
  for (let i = 0; i < lista.length; i += BLOQUE) {
    leidos.push(...(await Promise.all(lista.slice(i, i + BLOQUE).map(async (id) => {
      const normal = await obtenerDocumento(id);
      const colaborador = !normal?.medicoDatos && normal?.medicoId ? await obtenerDocumentoColaborador(id) : null;
      return { id, d: colaborador ?? normal };
    }))));
  }
  const datos = leidos.flatMap(({ id, d }) => (d ? [{ ...d, clave: id }] : []));
  const disponible = (doc: DocSeleccion, d: DatosDocumento) => d.datos.estado !== "borrador"
    && (doc !== "constancia" || d.motivo?.grupo !== "no_preventivo") && tiene[doc](d);
  const mascaras = elegir ? leerMascaras(sel, lista.length) : null;
  if (elegir && !mascaras) {
    const previas = leerMascaras(marcados, lista.length);
    const hora = new Intl.DateTimeFormat("es-VE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" });
    const fecha = new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeZone: "UTC" });
    const { data: atenciones } = lista.length
      ? await (await crearClienteServidor()).from("atenciones").select("id,contrato").in("id", lista)
      : { data: [] };
    const contratos = new Map((atenciones ?? []).map((a) => [a.id, a.contrato]));
    const filas = datos.filter((d) => d.datos.estado !== "borrador").map((d) => ({
      id: d.clave, trabajador: d.trabajador.nombre,
      detalle: [
        d.motivo?.nombre || "Consulta médica",
        fecha.format(new Date(`${d.datos.fecha}T00:00:00Z`)),
        Number.isFinite(Date.parse(d.hora)) ? hora.format(new Date(d.hora)) : "Hora sin registrar",
        contratos.get(d.clave) ? `Contrato ${contratos.get(d.clave)}` : d.empresa.razon_social,
      ].join(" · "),
      preseleccion: previas?.[lista.indexOf(d.clave)],
      documentos: DOCUMENTOS_SELECCION.map(([x]) => x).filter((x) => disponible(x, d)),
    }));
    if (!filas.length) notFound();
    return (
      <div className="min-h-dvh">
        <header className="mx-auto max-w-4xl space-y-2 px-4 py-5">
          <Link href="/documentos" className="text-sm underline">Volver a Documentos</Link>
          <h1 className="text-xl font-semibold">Elegir documentos para imprimir</h1>
        </header>
        <SeleccionLote filas={filas} impreso={impreso} />
      </div>
    );
  }
  if (elegir && !mascaras?.some(Boolean)) notFound();
  const hojas = elegir
    ? datos.flatMap((d) => DOCUMENTOS_SELECCION.filter(([x]) => disponible(x, d)
      && Boolean((mascaras?.[lista.indexOf(d.clave)] ?? 0) & mascaraDe(x))).map(([x]) => hoja(x, d)))
    : docs.flatMap((x) => datos.filter(tiene[x]).map((d) => hoja(x, d)));
  const titulo = elegir ? "Documentos seleccionados" : docs.map((x) => NOMBRE_DOCUMENTO[x]).join(" y ");

  return (
    <div className="min-h-dvh bg-neutral-100 print:bg-white">
      <BarraImpresion volver={elegir ? `/imprimir/lote?${new URLSearchParams({ seleccionar: "1", ids: lista.join(","), ...(impreso ? { impreso } : {}), ...(sel ? { marcados: sel } : {}) })}` : "/envios"} titulo={`${titulo} · ${elegir ? hojas.length : datos.length}`} bloqueado={!hojas.length} />
      {!hojas.length && <p className="mx-auto max-w-2xl rounded-lg bg-white p-6 text-center text-sm">No hay documentos para este lote.</p>}
      {hojas}
    </div>
  );
}

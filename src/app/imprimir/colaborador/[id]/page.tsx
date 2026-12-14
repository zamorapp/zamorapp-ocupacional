import Link from "next/link";
import { notFound } from "next/navigation";
import { obtenerDocumentoColaborador } from "@/lib/documento-colaborador";
import { faltantesRecipe } from "@/lib/documentos";
import { tieneTratamiento } from "@/lib/recipe";
import { obtenerSesion } from "@/lib/sesion";
import { BarraImpresion } from "../../barra";
import { TIPOS } from "../../tipos";

export default async function ImprimirColaborador({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const [{ id }, { doc }, sesion] = await Promise.all([params, searchParams, obtenerSesion()]);
  const datos = await obtenerDocumentoColaborador(id);
  if (!datos) notFound();
  const tipos = ["informe", "informe-trabajador", "atencion"] as (keyof typeof TIPOS)[];
  if (datos.datos.aptitud.clasificacion && datos.motivo?.grupo === "preventivo") tipos.push("constancia");
  if (datos.datos.interconsultas.length) tipos.push("referencia");
  const conTratamiento = tieneTratamiento(datos.datos);
  const faltan = conTratamiento ? faltantesRecipe(datos) : [];
  if (conTratamiento && !faltan.length) tipos.push("recipe");
  const tipo = tipos.find((t) => t === doc);
  if (doc && !tipo) notFound();
  const titulo = tipo ? TIPOS[tipo].titulo : "Documentos de la consulta";
  const volver = sesion.rol ? "/configuracion/usuarios/colaboradores/actividad" : "/colaboracion";
  if (tipo) {
    const Componente = TIPOS[tipo].Componente;
    return (
      <div className="min-h-dvh bg-neutral-100 print:bg-white">
        <BarraImpresion volver={`/imprimir/colaborador/${id}`} titulo={titulo} />
        <Componente d={datos} />
      </div>
    );
  }
  return (
    <div className="min-h-dvh">
      <BarraImpresion volver={volver} titulo={titulo} bloqueado />
      <main className="mx-auto max-w-3xl space-y-4 px-4">
        <h1 className="text-xl font-semibold">{datos.trabajador.nombre}</h1>
        <div className="flex flex-wrap gap-2">
          {tipos.map((t) => <Link key={t} prefetch={false} className="rounded-lg border bg-card px-3 py-2" href={`/imprimir/colaborador/${id}?doc=${t}`}>{TIPOS[t].titulo}</Link>)}
        </div>
        {faltan.length > 0 && <p className="text-sm">Para emitir el récipe faltan {faltan.join(", ")}.</p>}
      </main>
    </div>
  );
}

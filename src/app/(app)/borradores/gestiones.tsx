import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { GESTIONES, rutaGestion, type GestionModulo } from "@/lib/agentes/gestiones";
import { DecisionGestion } from "./gestion-decision";

const estados = ["pendiente", "aprobada", "descartada", "completada"] as const;
const etiquetas = ["Por revisar", "Aprobadas", "Descartadas", "Completadas"];
type Fila = {
  id: string; operacion: GestionModulo; detalle: string; agente: string; creado_en: string;
  empresa_id: string | null; trabajador_id: string | null; contrato: string | null; correo_destino: string | null; documento: string | null;
  empresa: {razon_social: string} | null; destino: {razon_social: string} | null; paciente: {nombres: string; apellidos: string} | null;
};

export async function Gestiones({org, filtro, pagina}: {org: string; filtro?: string; pagina?: string}) {
  const estado = estados.find((e) => e === filtro) ?? "pendiente";
  const n = Math.max(1, Math.min(100000, Number.parseInt(pagina ?? "",10) || 1));
  const base = "/borradores?gestiones=" + estado;
  const db = await crearClienteServidor();
  const { data, error } = await db.from("agentes_gestiones")
    .select("id,operacion,detalle,agente,creado_en,empresa_id,trabajador_id,contrato,correo_destino,documento,empresa:empresas!empresa_id(razon_social),destino:empresas!empresa_destino_id(razon_social),paciente:trabajadores!trabajador_id(nombres,apellidos)")
    .eq("org_id",org).eq("estado",estado).order("creado_en",{ascending:false}).order("id").range((n-1)*25,n*25);
  const filas = (data ?? []) as unknown as Fila[];
  return <section className="space-y-3" aria-labelledby="gestiones-del-agente">
    <h2 id="gestiones-del-agente" className="scroll-mt-20 text-lg font-semibold">Gestiones por módulo</h2>
    <p className="text-sm text-muted-foreground">Revisa cada propuesta. Al aprobarla podrás abrir el módulo para realizar la gestión y marcarla como completada.</p>
    <nav className="flex flex-wrap gap-2" aria-label="Estado de las gestiones">{estados.map((e,i)=>
      <Link key={e} href={"/borradores?gestiones="+e+"#gestiones-del-agente"} aria-current={estado===e?"page":undefined}
        className={"rounded-md border px-3 py-2 text-sm "+(estado===e?"bg-primary text-primary-foreground":"")}>{etiquetas[i]}</Link>)}</nav>
    {error ? <p role="alert">No se pudieron cargar las gestiones. Comprueba la conexión.</p> : !filas.length ? <p>No hay gestiones en esta página.</p> :
      <ul className="space-y-3">{filas.slice(0,25).map((f)=><li key={f.id} className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">{GESTIONES[f.operacion]?.titulo ?? "Gestión del agente"}</h3>
        <p className="text-sm text-muted-foreground">{[f.agente,new Date(f.creado_en).toLocaleString("es-VE",{timeZone:"America/Caracas"}),f.empresa?.razon_social,f.paciente && f.paciente.nombres+" "+f.paciente.apellidos,f.contrato && "Contrato "+f.contrato,f.destino && "Destino "+f.destino.razon_social].filter(Boolean).join(" · ")}</p>
        {f.correo_destino && <p className="break-words">Destinatario: {f.correo_destino} · Documento: {f.documento}</p>}
        <p className="whitespace-pre-wrap break-words">{f.detalle}</p>
        {estado==="aprobada" && GESTIONES[f.operacion] && <Link className="inline-block underline" href={rutaGestion(f.operacion,f.empresa_id,f.trabajador_id)}>Abrir módulo para realizar la gestión</Link>}
        {(estado==="pendiente" || estado==="aprobada") && <DecisionGestion id={f.id} pendiente={estado==="pendiente"} />}
      </li>)}</ul>}
    <div className="flex gap-4">{n>1 && <Link href={base+"&pagina="+(n-1)+"#gestiones-del-agente"}>Anterior</Link>}
      {filas.length>25 && <Link href={base+"&pagina="+(n+1)+"#gestiones-del-agente"}>Siguiente</Link>}</div>
  </section>;
}

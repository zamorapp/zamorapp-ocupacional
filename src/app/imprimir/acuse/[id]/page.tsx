import { Marca } from "../../componentes";
import { notFound } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { DOCS_TRABAJADOR, esDocTrabajador } from "@/lib/whatsapp-trabajador";
import { BarraImpresion } from "../../barra";

const formato = new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas" });
const fecha = (v: string | null | undefined) => v ? formato.format(new Date(v)) : "Pendiente";

export default async function ConstanciaAcuse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await obtenerSesion();
  if (!sesion.clinico || sesion.demo || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await crearClienteServidor();
  const { data, error } = await db.from("enlaces_trabajador")
    .select("id, documento, creado_en, trabajadores(nombres,apellidos), acuses_documentos_trabajador(recibido_en,pdf_entregado_en)")
    .or(`paquete.eq.${id},id.eq.${id}`).order("documento");
  if (error || !data?.length) notFound();
  const persona = data[0].trabajadores as unknown as { nombres: string; apellidos: string } | null;
  return <>
    <BarraImpresion titulo="Constancia de entrega documental" volver="/atencion" />
    <main className="mx-auto max-w-3xl space-y-4 bg-white p-7 text-black">
      <header className="space-y-1 border-b pb-3">
        <Marca nombre={sesion.organizacion} logo={null} />
        <p>{sesion.organizacion}</p>
        <h1 className="text-2xl font-semibold">Constancia de entrega documental</h1>
        <p>Trabajador {persona ? `${persona.nombres} ${persona.apellidos}` : "del expediente"}</p>
        <p>Enlace generado el {fecha(data[0].creado_en)}</p>
        <p className="break-all text-sm">Referencia {id}</p>
      </header>
      <table className="w-full text-left text-sm">
        <thead><tr><th>Documento</th><th>Recibido confirmado</th><th>PDF servido</th></tr></thead>
        <tbody>{data.map(d => {
          const a = d.acuses_documentos_trabajador as unknown as { recibido_en: string | null; pdf_entregado_en: string | null } | null;
          const nombre = esDocTrabajador(d.documento) ? DOCS_TRABAJADOR[d.documento].corto : d.documento;
          return <tr key={d.id} className="border-t"><td className="py-2">{nombre}</td><td>{fecha(a?.recibido_en)}</td><td>{fecha(a?.pdf_entregado_en)}</td></tr>;
        })}</tbody>
      </table>
      <p className="text-sm">«Recibido confirmado» registra la declaración hecha desde el enlace. «PDF servido» registra la respuesta de descarga del sistema.</p>
    </main>
  </>;
}

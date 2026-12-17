import { notFound } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion";
import { obtenerDocumento } from "@/lib/documentos";
import { puedeFirmarRegistro } from "@/lib/registro-documentos-servidor";
import { abrirEjemplar, idDeImpresion } from "@/lib/reimpresion-servidor";
import { VisorFirmado } from "../visor-firmado";

export const dynamic = "force-dynamic";
export const metadata = { title: "Original firmado · ZamorApp", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function OriginalFirmado({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const p = await searchParams;
  if (!idDeImpresion(id) || !idDeImpresion(p.archivo) || (p.fotos !== undefined && p.fotos !== "posteriores") ||
      Object.keys(p).some(k => k !== "archivo" && k !== "fotos")) notFound();
  const sesion = await obtenerSesion();
  if (!sesion.orgId || sesion.demo || !sesion.usuarioId || !puedeFirmarRegistro(sesion)) notFound();
  const d = await obtenerDocumento(id);
  if (!d) notFound();
  const vista = await abrirEjemplar(sesion, d, p.archivo, p.fotos === "posteriores");
  if (!vista) notFound();
  return <VisorFirmado key={vista.url} consulta={id} {...vista} />;
}

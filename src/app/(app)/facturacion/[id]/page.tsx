import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { listarServicios, obtenerCobro, preciosEmpresa, tasasBcv } from "@/lib/facturacion";
import { sinAdministracion } from "@/lib/sesion-roles";
import { obtenerSesion } from "@/lib/sesion";
import { EditorCobro } from "./editor-cobro";
import { ArchivoFiscal } from "./archivo-fiscal";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cobro o presupuesto" };
export const dynamic = "force-dynamic";

export default async function Cobro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await obtenerSesion();
  if (sinAdministracion(sesion.rol, sesion.titularAdministrativo)) notFound();
  const cobro = await obtenerCobro(id);
  if (!cobro) notFound();
  const [servicios, precios, tasas] = await Promise.all([listarServicios(true), preciosEmpresa(cobro.empresaId), tasasBcv(cobro.fecha)]);
  const fiscal = !sesion.demo
    && cobro.tipo === "cobro" && ["emitida", "pagada"].includes(cobro.estado) && !!cobro.numeroFacturaFiscal;
  const adjunto = fiscal ? await cargarArchivoFiscal(id) : null;
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href="/facturacion" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Facturación
      </Link>
      <EditorCobro inicial={cobro} servicios={servicios} precios={precios} tasas={tasas} editable={!sesion.demo} />
      {adjunto && <ArchivoFiscal key={id + ":" + adjunto.existe} id={id} numero={cobro.numeroFacturaFiscal!} {...adjunto} />}
    </div>
  );
}

async function cargarArchivoFiscal(id: string) {
  const supabase = await crearClienteServidor();
  const archivo = await supabase.from("facturas_fiscales").select("cobro_id").eq("cobro_id", id).maybeSingle();
  return { existe: Boolean(archivo.data), leido: !archivo.error };
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { listarServicios, obtenerCobro, preciosEmpresa, tasasBcv } from "@/lib/facturacion";
import { obtenerSesion } from "@/lib/sesion";
import { EditorCobro } from "./editor-cobro";
import { ArchivoFiscal } from "./archivo-fiscal";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cobro o presupuesto" };
export const dynamic = "force-dynamic";

export default async function Cobro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [cobro, sesion] = await Promise.all([obtenerCobro(id), obtenerSesion()]);
  if (!cobro) notFound();
  const [servicios, precios, tasas] = await Promise.all([listarServicios(true), preciosEmpresa(cobro.empresaId), tasasBcv(cobro.fecha)]);
  const fiscal = !sesion.demo && ["administrador", "gerente_medico"].includes(sesion.rol ?? "")
    && cobro.tipo === "cobro" && ["emitida", "pagada"].includes(cobro.estado) && !!cobro.numeroFacturaFiscal;
  const adjunto = fiscal ? await cargarArchivoFiscal(id) : null;
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href="/facturacion" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Facturación
      </Link>
      <EditorCobro inicial={cobro} servicios={servicios} precios={precios} tasas={tasas} editable={!sesion.demo && ["administrador", "gerente_medico", "recepcion"].includes(sesion.rol ?? "")} />
      {adjunto && <ArchivoFiscal key={id + ":" + adjunto.existe} id={id} numero={cobro.numeroFacturaFiscal!} {...adjunto} />}
    </div>
  );
}

async function cargarArchivoFiscal(id: string) {
  const supabase = await crearClienteServidor();
  const archivo = await supabase.from("facturas_fiscales").select("cobro_id").eq("cobro_id", id).maybeSingle();
  const existe = Boolean(archivo.data);
  const personas = existe ? await supabase.rpc("destinatarios_factura_fiscal", { p_cobro: id }) : null;
  return { existe, destinatarios: personas?.data ?? [], leido: !archivo.error && !personas?.error };
}

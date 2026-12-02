import { crearClienteServidor } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: ruta } = await supabase.rpc("constancia_servicio_colaborador", { p_solicitud: id });
  if (!ruta) return new Response(null, { status: 404 });
  const { data: pdf } = await supabase.storage.from("solicitudes").download(ruta);
  if (!pdf) return new Response(null, { status: 404 });
  return new Response(pdf, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="Constancia-de-prestacion-de-servicios.pdf"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

import { crearClienteServidor } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: ruta } = await supabase.rpc("abrir_historico_externo", { p_adjunto: id });
  if (!ruta) return new Response(null, { status: 404 });
  const { data: pdf } = await supabase.storage.from("adjuntos").download(ruta);
  if (!pdf) return new Response(null, { status: 404 });
  return new Response(pdf, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="Evaluacion-externa.pdf"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

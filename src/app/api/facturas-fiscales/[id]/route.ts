import { crearClienteServidor } from "@/lib/supabase/server";
import { sinAdministracion } from "@/lib/sesion-roles";
import { obtenerSesion } from "@/lib/sesion";

export const dynamic = "force-dynamic";
const BUCKET = "facturas-fiscales";
const MAXIMO = 4 * 1024 * 1024;
const FORMATOS = {
  "application/pdf": { extension: "pdf", firma: [37, 80, 68, 70, 45] },
  "image/jpeg": { extension: "jpg", firma: [255, 216, 255] },
  "image/png": { extension: "png", firma: [137, 80, 78, 71, 13, 10, 26, 10] },
} as const;
type Contexto = { params: Promise<{ id: string }> };
const idValido = (id: string) => /^[a-f0-9-]{36}$/.test(id);
const responder = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(_: Request, { params }: Contexto) {
  const { id } = await params;
  if (!idValido(id)) return responder("Factura no disponible.", 404);
  // La base comprueba además la empresa y la organización. Una autorización antigua del portal no da acceso fiscal.
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId || sinAdministracion(sesion.rol, sesion.titularAdministrativo)) {
    return responder("Factura no disponible.", 404);
  }
  const supabase = await crearClienteServidor();
  const { data: factura } = await supabase.from("facturas_fiscales").select("numero,ruta,tipo").eq("org_id", sesion.orgId).eq("cobro_id", id).maybeSingle();
  if (!factura) return responder("Factura no disponible.", 404);
  const { data: archivo } = await supabase.storage.from(BUCKET).download(factura.ruta);
  if (!archivo) return responder("No se pudo descargar el escaneo. Comprueba la conexión.", 503);
  const nombre = `Factura ${factura.numero}.${factura.ruta.split(".").at(-1)}`;
  return new Response(archivo, { headers: {
    "Content-Type": factura.tipo,
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nombre)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

export async function POST(req: Request, { params }: Contexto) {
  const { id } = await params;
  if (!idValido(id)) return responder("Factura no disponible.", 404);
  if (req.headers.get("sec-fetch-site") === "cross-site") return responder("Origen no autorizado.", 403);
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId || sinAdministracion(sesion.rol, sesion.titularAdministrativo)) {
    return responder("Tu sesión no puede adjuntar facturas.", 403);
  }
  const supabase = await crearClienteServidor();
  const { data: cobro } = await supabase.from("cobros").select("numero_factura_fiscal,estado,tipo")
    .eq("id", id).eq("org_id", sesion.orgId).maybeSingle();
  if (cobro?.tipo !== "cobro" || !cobro.numero_factura_fiscal?.trim() || !["emitida", "pagada"].includes(cobro.estado)) {
    return responder("La nota debe estar emitida y tener número fiscal guardado.", 409);
  }
  const datos = await req.formData().catch(() => null);
  const archivo = datos?.get("archivo");
  if (!(archivo instanceof File) || archivo.size < 1 || archivo.size > MAXIMO) return responder("El escaneo debe pesar hasta 4 MB.", 400);
  const formato = FORMATOS[archivo.type as keyof typeof FORMATOS];
  if (!formato || !Object.hasOwn(FORMATOS, archivo.type)) return responder("Adjunta un PDF, JPG o PNG.", 400);
  const firma = new Uint8Array(await archivo.slice(0, formato.firma.length).arrayBuffer());
  if (!formato.firma.every((byte, i) => firma[i] === byte)) return responder("El contenido no coincide con el formato del archivo.", 400);
  const ruta = `${sesion.orgId}/${id}/${crypto.randomUUID()}.${formato.extension}`;
  const bucket = supabase.storage.from(BUCKET);
  const subida = await bucket.upload(ruta, archivo, { contentType: archivo.type, upsert: false });
  if (subida.error) return responder("No se pudo guardar el escaneo. Revisa la conexión y si ya hay un archivo asociado.", 409);
  const registro = await supabase.rpc("registrar_factura_fiscal", { p_cobro: id, p_ruta: ruta });
  if (registro.error) {
    await bucket.remove([ruta]);
    return responder("No se pudo asociar el escaneo a la factura. Recarga la nota antes de reintentar.", 409);
  }
  return Response.json({ ok: true });
}

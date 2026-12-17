import { indicesClinicos } from "@/lib/historia-clinica";
import { camposCompletos, destinoConsentimiento } from "@/lib/consentimiento-informe";
import { decisionValida } from "@/lib/resultados-firma";
import { rutaPermitidaPorRol } from "@/lib/acceso-enfermeria";
import { obtenerSesion } from "@/lib/sesion";
import { validarPies } from "@/lib/material-informe";
import { cookies } from "next/headers";
import { pdfConNavegador, pdfRegistroConNavegador, rutaImprimir } from "@/lib/pdf-navegador";
import { crearClienteServidor } from "@/lib/supabase/server";
import { clienteAnonimo } from "@/lib/supabase/anonimo";
import { TOKEN_REGISTRO } from "@/lib/solicitudes-paciente";
import { DOCS_REGISTRO, docsElegidos, esDocRegistro, esParteOrden, PARTES_ORDEN, type VistaRegistro } from "@/lib/registro-documentos";
import { cabeceraPdf, pdfRegistroDisponible, reservarPdfRegistro } from "@/lib/registro-pdf";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Única función con Chromium (ver pdf-servidor.ts). La llaman las acciones del propio servidor con las cookies de
// quien envía; el Chromium abre las páginas de /imprimir con esa sesión y la RLS decide qué datos salen.
export async function POST(req: Request) {
  // Desde un navegador solo se acepta el mismo sitio (las acciones del servidor no mandan Origin)
  const origen = req.headers.get("origin");
  if (origen && new URL(origen).host !== new URL(req.url).host) return Response.json({ error: "Origen no permitido" }, { status: 403 });
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ error: "La sesión venció: vuelve a entrar y repite el envío." }, { status: 401 });

  const { rutas, ejemplar } = await req.json().catch(() => ({ rutas: null }));
  if (!Array.isArray(rutas) || !rutas.length || rutas.length > 4 || rutas.some((r) => typeof r !== "string" || !rutaImprimir(r))) {
    return Response.json({ error: "Rutas no válidas" }, { status: 400 });
  }
  // Revisar todos los destinos normalizados antes de abrir el navegador o generar el primer PDF.
  const sesion = await obtenerSesion();
  if (!sesion.rol || rutas.some((ruta) => {
    const destino = new URL(rutaImprimir(ruta)!);
    return !rutaPermitidaPorRol(sesion.rol, destino.pathname + destino.search, sesion.titularAdministrativo, sesion.estadoActividades?.habilitadas ?? []);
  })) {
    return Response.json({ error: "Sin permiso para generar este documento." }, { status: 403 });
  }
  try {
    if (ejemplar && (rutas.length!==1 ||
      (ejemplar.revisadas !== undefined && (!indicesClinicos(ejemplar.revisadas) || !rutas[0].startsWith("/imprimir/expediente/"))) ||
      (ejemplar.consentimiento !== undefined && (!camposCompletos(ejemplar.consentimiento) || !destinoConsentimiento(rutas[0]))) ||
      (ejemplar.resultados !== undefined && (!decisionValida(ejemplar.resultados) || !destinoConsentimiento(rutas[0]))) ||
      (ejemplar.fotos !== undefined && (!validarPies(ejemplar.fotos) || !rutas[0].startsWith("/imprimir/informe/"))) || typeof ejemplar.imagen!=="string" || ejemplar.imagen.length>300000 ||
      !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(ejemplar.imagen) ||
      typeof ejemplar.resumen!=="string" || !/^[a-f0-9]{64}$/.test(ejemplar.resumen))) {
      return Response.json({error:"Ejemplar no válido"},{status:400});
    }
    const pdfs = await pdfConNavegador(rutas, (await cookies()).getAll(), ejemplar);
    if(ejemplar) return new Response(new Uint8Array(pdfs[0]),{headers:{"Content-Type":"application/pdf","Cache-Control":"private, no-store"}});
    return Response.json({ pdfs: pdfs.map((p) => p.toString("base64")) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo preparar el documento." }, { status: 500 });
  }
}

// Enlace del paciente, sin sesión: GET /api/pdf?registro=<token>&tipo=orden&parte=laboratorio devuelve la hoja en PDF
// aplanado con la firma y el sello del médico incrustados (registro-pdf.ts). La base decide con el token: llenado,
// vigente, con «Firmados a mi nombre» y dentro de la ventana de descarga. Cada PDF entregado abre (o respeta) esa ventana.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const token = q.get("registro") ?? "", tipo = q.get("tipo") ?? "", parte = q.get("parte") ?? undefined;
  const sinCache = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
  if (!TOKEN_REGISTRO.test(token) || !esDocRegistro(tipo) || (parte !== undefined && (tipo !== "orden" || !esParteOrden(parte)))) {
    return Response.json({ error: "Enlace no válido." }, { status: 400, headers: sinCache });
  }
  const supabase = clienteAnonimo();
  if (!supabase || !pdfRegistroDisponible()) return Response.json({ error: "sin-pdf" }, { status: 503, headers: sinCache });
  const { data } = await supabase.rpc("documentos_registro_paciente", { p_token: token });
  const v = data as VistaRegistro | null;
  if (!v || !docsElegidos(v.documentos).includes(tipo)) return Response.json({ error: "Tus documentos ya no están disponibles en este enlace." }, { status: 410, headers: sinCache });
  if (!v.firmado) return Response.json({ error: "sin-firma" }, { status: 409, headers: sinCache });
  // Máximo 20 PDF por enlace (cada uno lanza un Chromium): pasado el límite, el paciente usa «Descargar igual»
  if (!(await reservarPdfRegistro(token))) return Response.json({ error: "limite" }, { status: 429, headers: sinCache });
  try {
    const ruta = `/registro/${token}/documento/${tipo}${parte ? `?parte=${parte}` : ""}`;
    const pdf = await pdfRegistroConNavegador(ruta, cabeceraPdf());
    // Los 30 minutos arrancan solo cuando el PDF salió de verdad: un intento fallido no cuenta como descarga
    await supabase.rpc("marcar_descarga_registro", { p_token: token });
    const nombre = (parte && esParteOrden(parte) ? `Orden de ${PARTES_ORDEN[parte]}` : DOCS_REGISTRO[tipo].nombre)
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-");
    return new Response(new Uint8Array(pdf), {
      headers: { ...sinCache, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${nombre}-${v.persona.cedula.replace(/[^A-Za-z0-9-]/g, "")}.pdf"` },
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo preparar el documento." }, { status: 500, headers: sinCache });
  }
}

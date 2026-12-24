import { createClient } from "@supabase/supabase-js";
import { DOCS_TRABAJADOR, GRUPOS_DOCUMENTOS, esDocTrabajador } from "@/lib/whatsapp-trabajador";

export const dynamic = "force-dynamic";

// Documentos que el servicio médico le envió al trabajador por WhatsApp (un enlace con los que el médico marcó).
// GET muestra la lista; cada documento se baja con POST (la cédula viaja en el cuerpo, nunca en la URL).
// listar_enlace_trabajador y abrir_enlace_trabajador validan vencimiento, anulación y cédula, y anotan cada apertura.

type Fila = { anulado: boolean; vence: string; iniciado: boolean; documento: string; pide_cedula: boolean; vigente: boolean; bloqueado: boolean; servicio: string | null; telefono_servicio: string | null };

const CABECERAS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const html = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const pagina = (titulo: string, cuerpo: string, estado = 200) =>
  new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${html(titulo)}</title>
<style>
:root{color-scheme:light dark;--f:#f6f8f8;--t:#1d2a2c;--s:#5b6b6d;--b:#d7dfe0;--c:#fff;--p:#0b6b62;--a:#9a3412}
@media (prefers-color-scheme:dark){:root{--f:#0f1718;--t:#e6eeee;--s:#9fb0b2;--b:#2a3a3c;--c:#162224;--p:#4fc3b4;--a:#fdba74}}
*{box-sizing:border-box}body{font-family:system-ui,sans-serif;margin:0;padding:16px;background:var(--f);color:var(--t);min-height:100dvh;display:grid;place-items:center}
main{width:100%;max-width:440px}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:14px 0 6px}p{color:var(--s);margin:0 0 16px;line-height:1.45}
.doc{display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;margin:0 0 10px;border:1px solid var(--b);border-radius:12px;background:var(--c);color:var(--t);font:inherit;font-size:16px;text-align:left;cursor:pointer}
.doc:hover{border-color:var(--p)}.doc span{flex:1}.doc small{color:var(--s)}.doc[disabled]{opacity:.55;cursor:not-allowed}
.doc button{font:inherit;font-size:14px;min-height:42px;padding:5px 8px;border:1px solid var(--b);border-radius:8px;background:var(--f);color:var(--p);cursor:pointer;margin:2px 0}.doc button:disabled{opacity:.5;cursor:not-allowed}
label{display:block;font-weight:600;margin:0 0 6px}input{width:100%;height:48px;font-size:22px;letter-spacing:.4em;text-align:center;border:1px solid var(--b);border-radius:10px;background:var(--c);color:var(--t);margin:0 0 6px}
.nota{font-size:13px;margin:0 0 16px}.marca{color:var(--p);font-weight:700;font-size:14px;margin:0 0 8px}.error{color:var(--a);font-weight:600}a{color:var(--p)}
</style></head><body><main>${cuerpo}</main></body></html>`,
    { status: estado, headers: { ...CABECERAS, "Content-Type": "text/html; charset=utf-8" } },
  );

const llamar = (telefono?: string | null) => {
  const tel = telefono?.replace(/[^\d+]/g, "");
  return tel ? `<p><a href="tel:${tel}">Llamar</a></p>` : "";
};
const noDisponible = (servicio?: string | null, telefono?: string | null, motivo = "Verifica que copiaste el enlace completo.") => {
  const a = servicio ? `a ${html(servicio)}${telefono ? `, ${html(telefono)}` : ""}` : "al servicio médico";
  return pagina("Enlace no disponible", `<h1>Este enlace ya no está disponible</h1><p>${motivo} Pídeselo de nuevo ${a}.</p>${llamar(telefono)}`, 404);
};

function cliente() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && clave ? createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

const tokenValido = (t: string) => /^[A-Za-z0-9_-]{40,64}$/.test(t);

async function listar(token: string) {
  const supabase = cliente();
  if (!tokenValido(token)) return [];
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("estado_enlace_trabajador", { p_token: token });
  if (error) return null;
  return (data as Fila[] | null) ?? [];
}

function lista(filas: Fila[], error = "", confirmacion = "") {
  const vigentes = filas.filter((f) => f.vigente && esDocTrabajador(f.documento));
  const { servicio, telefono_servicio, bloqueado } = filas[0];
  if (!vigentes.length) return noDisponible(servicio, telefono_servicio, filas.some(f => f.anulado)
    ? "El servicio médico retiró este envío. Si se corrigió la consulta, necesitas un enlace nuevo."
    : "Terminó el plazo de descarga.");
  const limite = new Date(vigentes[0].vence).toLocaleString("es-VE", { timeZone: "America/Caracas" });
  const plazo = vigentes[0].iniciado ? "Puedes volver a descargar los PDF hasta el " + limite
    : "Haz la primera descarga antes del " + limite;

  const cedula = vigentes.some((f) => f.pide_cedula);
  const porTipo = new Map(vigentes.map((f) => [f.documento, f]));
  const botones = GRUPOS_DOCUMENTOS.map(({ titulo, documentos }) => {
    const grupo = documentos.flatMap((tipo) => {
      const f = porTipo.get(tipo);
      if (!f) return [];
      const d = DOCS_TRABAJADOR[tipo];
      const off = f.pide_cedula && bloqueado;
      return [`<div class="doc"><span>${html(d.corto)}${f.pide_cedula ? "<br><small>pide tu cédula</small>" : ""}</span><div><button name="accion" value="descargar:${html(tipo)}"${off ? " disabled" : ""}>Descargar PDF</button><br><button name="accion" value="confirmar:${html(tipo)}"${off ? " disabled" : ""}>Confirmo que lo recibí</button></div></div>`];
    });
    return grupo.length ? `<h2>${html(titulo)}</h2>${grupo.join("")}` : "";
  }).join("");
  const campo = cedula
    ? bloqueado
      ? `<p class="error">Se escribió mal la cédula 5 veces. Pídele al servicio que te lo envíe de nuevo${telefono_servicio ? ` (${html(telefono_servicio)})` : ""}.</p>${llamar(telefono_servicio)}`
      : `<label for="cedula">4 últimos dígitos de tu cédula</label><input id="cedula" name="cedula" required type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="••••"><p class="nota">Usa la misma clave para cada documento.</p>`
    : "";
  return pagina(
    "Tus documentos",
    `${servicio ? `<p class="marca">&#10010; ${html(servicio)}</p>` : ""}<h1>Tus documentos</h1><p>${servicio ? `De ${html(servicio)}. ` : ""}Descarga cada PDF y confirma que lo recibiste. ${html(plazo)} (hora de Venezuela). Puedes descargar varias veces durante los siete días desde el primer acceso válido.</p>${error ? `<p class="error" role="alert">${html(error)}</p>` : ""}${confirmacion ? `<p class="marca" role="status">${html(confirmacion)}</p>` : ""}<form method="post">${campo}${botones}</form>`,
  );
}

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const filas = await listar(token);
  if (!filas) return pagina("Servicio temporalmente no disponible", "<h1>Intenta de nuevo en unos minutos</h1><p>No pudimos comprobar el enlace.</p>", 503);
  if (!filas.length) return noDisponible();
  return lista(filas);
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const filas = await listar(token);
  if (!filas) return pagina("Servicio temporalmente no disponible", "<h1>Intenta de nuevo en unos minutos</h1><p>No pudimos comprobar el enlace.</p>", 503);
  if (!filas.length) return noDisponible();
  const form = await request.formData().catch(() => null);
  const [accion, documento, extra] = String(form?.get("accion") ?? "").split(":");
  const cedula = String(form?.get("cedula") ?? "").slice(0, 20);
  if (extra !== undefined || !esDocTrabajador(documento) || !["descargar", "confirmar"].includes(accion)) return lista(filas, "Elige un documento.");
  const { data, error } = await cliente()!.rpc("entregar_documento_trabajador", {
    p_token: token,
    p_documento: documento,
    p_cedula: cedula || null,
    p_accion: accion,
  });
  if (error) return lista(filas, "No pudimos comprobar la entrega. Vuelve a intentarlo.");
  const r = (data as { nombre: string | null; contenido_base64: string | null; error: string | null }[] | null)?.[0];
  if (accion === "confirmar" && r?.nombre && !r.error) return lista((await listar(token)) ?? filas, "", "Registramos que recibiste el documento.");
  if (r?.contenido_base64 && r.nombre)
    return new Response(Buffer.from(r.contenido_base64, "base64"), {
      headers: { ...CABECERAS, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(r.nombre)}` },
    });
  const nuevas = (await listar(token)) ?? filas;
  if (r?.error === "cedula") return lista(nuevas, cedula ? "La cédula no coincide. Revisa los 4 últimos dígitos." : "Escribe los 4 últimos dígitos de tu cédula.");
  if (r?.error === "bloqueado") return lista(nuevas);
  return lista(nuevas, "Ese documento ya no está disponible.");
}

import "server-only";
import { listarServicios, preciosEmpresa } from "@/lib/facturacion";
import { type Atencion, type AtencionPorCobrar, CODIGO_CURA, esServicioCura, type Servicio, servicioParaMotivo } from "@/lib/facturacion-tipos";
import { guardarProcedimientos, PROCEDIMIENTOS_CONSULTA } from "@/lib/procedimientos-consulta";
import { obtenerSesion } from "@/lib/sesion";
import { sinAdministracion } from "@/lib/sesion-roles";
import { crearClienteServidor } from "@/lib/supabase/server";

// El baremo inicial se presenta al titular sin escribir al abrir una pantalla.
// Al editarlo se guarda en el catálogo habitual, que admite precios por empresa.
const CURA_INICIAL: Servicio = {
  id: "", codigo: CODIGO_CURA, nombre: "Realización de curas", categoria: "consulta",
  unidad: "servicio", precioUsd: 50, motivos: "", activo: true,
};
const CONSULTA_INICIAL_USD = 30;

export function conTarifaCura(servicios: Servicio[]) {
  return servicios.some(esServicioCura) ? servicios : [...servicios, CURA_INICIAL];
}

// El selector ordena «Cura» primero. La coincidencia exige la línea final
// completa y en orden. PostgREST filtra en la base y devuelve solo los ids.
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const inicio = guardarProcedimientos("", ["Cura"]);
const resto = PROCEDIMIENTOS_CONSULTA.filter(p => p !== "Cura")
  .map(p => `(${literal(guardarProcedimientos("", ["Cura", p]).slice(inicio.length))})?`).join("");
const PATRON_CURA = `(^|\\n)${literal(inicio)}${resto}$`;

async function curasPendientes(orgId: string, empresaId: string, pendientes: Atencion[]) {
  const ids = pendientes.filter(a => a.precioExternoUsd === null).map(a => a.id);
  const curas = new Set<string>();
  if (!ids.length) return curas;
  const cliente = await crearClienteServidor();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await cliente.from("consultas").select("id")
      .eq("org_id", orgId).eq("empresa_id", empresaId).in("id", ids.slice(i, i + 100))
      .filter("observacion_privada", "match", PATRON_CURA);
    if (error || !data) throw new Error("No se pudieron comprobar los honorarios de las curas. Vuelve a intentar.");
    for (const fila of data) curas.add(fila.id);
  }
  return curas;
}

function sumarCura(a: Atencion, servicios: Servicio[], suplemento: Servicio) {
  // Una evaluación ocupacional o un importe externo conservan su propio precio.
  if (a.precioExternoUsd !== null || !suplemento.activo) return null;
  const base = servicioParaMotivo(servicios, a.motivoCodigo);
  if (base && base.categoria !== "consulta") return null;
  const nombre = a.motivo?.trim().toLowerCase();
  if (!base && !/^(CMG|MOR|CMO)$/i.test(a.motivoCodigo ?? "") && !nombre?.startsWith("consulta ")) return null;
  // El servicio puede haberse desactivado o existir sin la casilla del motivo.
  const equivalente = base ?? servicios.find(s => s.categoria === "consulta" &&
    (s.nombre.trim().toLowerCase() === nombre ||
     (!!a.motivoCodigo && s.motivos.split(",").some(m => m.trim().toUpperCase() === a.motivoCodigo?.toUpperCase()))));
  if (equivalente && !equivalente.activo) return null;
  const consultaUsd = equivalente?.precioUsd ?? CONSULTA_INICIAL_USD;
  const curaUsd = suplemento.precioUsd;
  const totalUsd = (Math.round(consultaUsd * 100) + Math.round(curaUsd * 100)) / 100;
  return { consultaUsd, curaUsd, totalUsd };
}

export async function prepararCobro(empresaId: string, atenciones: Atencion[]) {
  const sesion = await obtenerSesion();
  if (!sesion.orgId || sesion.demo || sinAdministracion(sesion.rol, sesion.titularAdministrativo)) {
    throw new Error("No se puede acceder a los honorarios.");
  }
  const pendientes = atenciones.filter(a => !a.cobroId && a.estado !== "borrador");
  const [catalogo, precios, curas] = await Promise.all([
    listarServicios(), preciosEmpresa(empresaId),
    sesion.clinico ? curasPendientes(sesion.orgId, empresaId, pendientes) : new Set<string>(),
  ]);
  const tarifas = conTarifaCura(catalogo).map(s => ({ ...s, precioUsd: precios[s.id] ?? s.precioUsd }));
  const suplemento = tarifas.find(esServicioCura)!;
  const bases = tarifas.filter(s => !esServicioCura(s));
  const filas: AtencionPorCobrar[] = pendientes.map(a => ({
    id: a.id, paciente: a.paciente, cedula: a.cedula, fecha: a.fecha,
    motivo: a.motivo, motivoCodigo: a.motivoCodigo, contrato: a.contrato, precioExternoUsd: a.precioExternoUsd,
    cura: curas.has(a.id) ? sumarCura(a, bases, suplemento) : null,
  }));
  return { filas, servicios: tarifas.filter(s => s.id && s.activo) };
}

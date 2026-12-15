import { sinAdministracion } from "@/lib/sesion-roles";
import writeXlsxFile, { type Row } from "write-excel-file/node";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { datosOrganizacion } from "@/lib/organizacion";
import { puedePortal } from "@/lib/permisos-portal";
import { obtenerSesion } from "@/lib/sesion";
import { rangoRelacion, relacionMensual, resumenRelacion } from "@/lib/ordenes";
import { registrarActividadRRHH } from "@/lib/actividad-rrhh";
import { crearClienteServidor } from "@/lib/supabase/server";
import { after } from "next/server";

export const dynamic = "force-dynamic";

const ENCABEZADO = { fontWeight: "bold", backgroundColor: "#E6F2F0" } as const;
const nombreArchivo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

// Excel de la relación: mismas filas y período que la pantalla.
export async function GET(req: Request) {
  const sesion = await obtenerSesion();
  if ((sinAdministracion(sesion.rol, sesion.titularAdministrativo) && !["gerente_empresa", "auditor"].includes(sesion.rol ?? "")) || !puedePortal(sesion, "relacion") || !puedePortal(sesion, "descargas")) {
    return new Response("Sin permiso para ver la relación de atendidos", { status: 403 });
  }
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const empresas = soloEmpresas(await listarEmpresas(true));
  const empresa = q.empresa ? empresas.find((e) => e.id === q.empresa) : empresas.length === 1 ? empresas[0] : null;
  if (!empresa) return new Response("Elige la empresa", { status: 400 });
  const { mes, desde, hasta, etiqueta, clave } = rangoRelacion(q);
  const [filas, org] = await Promise.all([relacionMensual(empresa.id, desde, hasta), datosOrganizacion()]);
  const r = resumenRelacion(filas);
  // Elegir qué columnas generar aquí. Una respuesta de una base anterior puede traer datos de cobro.
  const anchos = [12, 30, 14, 22, 26, 10];

  const datos: Row[] = [
    [{ value: org.nombre, fontWeight: "bold", fontSize: 13 }],
    [{ value: "Relación de evaluaciones realizadas", fontWeight: "bold", fontSize: 12 }],
    [`${empresa.razonSocial} · ${etiqueta}`],
    [`${r.total} realizadas · ${r.conOrden} con orden`],
    [],
    ["Fecha", "Trabajador", "Cédula", "Cargo", "Evaluación", "Orden Nº"].map((value) => ({ value, ...ENCABEZADO })),
    ...filas.map((f) => [
      { value: new Date(f.fecha + "T00:00:00Z"), format: "dd/mm/yyyy" },
      f.trabajador, f.cedula, f.cargo, f.evaluacion,
      f.orden,
    ] as Row),
  ];
  const buffer = await writeXlsxFile([{ data: datos, sheet: "Relación", columns: anchos.map((width) => ({ width })), stickyRowsCount: 6 }]).toBuffer();
  if (sesion.rol === "gerente_empresa" && req.method === "GET") {
    const supabase = await crearClienteServidor();
    after(() => registrarActividadRRHH(supabase, "relacion_entregada", empresa.id, mes));
  }
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="relacion-${nombreArchivo(empresa.razonSocial)}-${clave}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

import Link from "next/link";
import { FileCheck2, Files, FileText, PenLine, Stethoscope } from "lucide-react";
import { ETIQUETA_ESTADO_CONSULTA } from "@/lib/consultas-tipos";
import { ESTILO_APTITUD } from "@/lib/pacientes";
import { corta, rutaPeriodo, TITULOS_HISTORIA, type Sintesis } from "@/lib/historia-clinica";
import { rutaCierreFirma } from "@/lib/anexos-firma";
import { rutaFirmada, type CopiaFirmada } from "@/lib/reimpresion";
import { Button } from "@/components/ui/button";
import { MenuImprimir } from "./menu-imprimir";
import { MenuProximaEvaluacion } from "@/app/(app)/atencion/proxima-evaluacion";
import { cn } from "@/lib/utils";

export type FilaClinica = Pick<Sintesis, "fecha" | "estado" | "tipo" | "motivo" | "dx" | "sano" |
  "sinClasificar" | "tratamiento" | "reposos" | "procedimientos" | "aptitud" | "resultado" | "id"> & {
    permiteFirma: boolean; original?: CopiaFirmada;
  };
const titulos = ["Fecha y evaluación", "Diagnósticos", "Tratamiento", "Reposo médico", "Procedimientos", "Aptitud", "Acciones"];
const rotulo = "block text-xs font-medium text-muted-foreground @min-[1020px]:sr-only";
const celda = "min-w-0 align-top @min-[1020px]:px-3 @min-[1020px]:py-4";
const accion = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:ring-2";
function Indicador({ si }: { si: boolean }) {
  return si ? <span className="font-semibold text-foreground">Sí</span> : <span className="text-muted-foreground">No consta</span>;
}

// Componente de servidor. Los campos libres de la historia, notas privadas,
// rutas de archivo y datos de otras empresas no se pasan a los menús.
export function TablaConsultasClinicas({ trabajador, filas, programar }: {
  trabajador: string; filas: FilaClinica[]; programar?: string;
}) {
  const cantidad = filas.filter(c => c.estado !== "borrador").length;
  return <section className="@container min-w-0 space-y-3" aria-label="Atenciones médicas">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Stethoscope className="size-5 text-primary" />Historia clínica laboral</h2>
        <p className="text-sm text-muted-foreground">{cantidad} {cantidad === 1 ? "atención finalizada" : "atenciones finalizadas"}
          {filas.length > cantidad ? " · " + (filas.length - cantidad) + " en borrador" : ""}</p>
      </div>
      {cantidad > 0 && <div className="flex flex-wrap gap-2">
        {(["historia", "general"] as const).map(modo => <Button key={modo} asChild variant={modo === "historia" ? "default" : "outline"}
          className="min-h-11 flex-1 @lg:flex-none">
          <Link prefetch={false} target="_blank" rel="noopener noreferrer" href={rutaPeriodo(trabajador, modo)}>
            {modo === "historia" ? <Files /> : <FileText />}{TITULOS_HISTORIA[modo]}
          </Link>
        </Button>)}
      </div>}
    </div>
    {filas.length === 0 ? <p className="rounded-xl border p-8 text-center text-muted-foreground">Sin consultas registradas.</p> :
      <div className="rounded-2xl border bg-card text-card-foreground">
        <table className="block w-full text-left text-sm [overflow-wrap:anywhere] @min-[1020px]:table @min-[1020px]:table-fixed">
          <caption className="sr-only">Evaluaciones del servicio médico, de más reciente a más antigua</caption>
          <thead className="hidden bg-muted/50 text-xs text-muted-foreground @min-[1020px]:table-header-group">
            <tr>{titulos.map((t,i) => <th key={t} scope="col" className="px-3 py-3 font-semibold"
              style={{ width: [18,22,10,13,12,10,15][i] + "%" }}>{t}</th>)}</tr>
          </thead>
          <tbody className="block divide-y @min-[1020px]:table-row-group">
            {filas.map(c => <tr key={c.id} className="relative grid grid-cols-2 gap-x-4 gap-y-3 p-4 transition-colors hover:bg-muted/30 @md:grid-cols-4 @min-[1020px]:table-row">
              <th scope="row" className={cn(celda, "col-span-2 text-left font-normal")}>
                <Link prefetch={false} className="block space-y-0.5 rounded focus-visible:ring-2 hover:underline" href={"/atencion/" + c.id}>
                  <span className="block text-xs font-semibold tabular-nums text-primary">{corta(c.fecha)}</span>
                  <span className="block font-semibold">{c.motivo}</span>
                  <span className="block text-xs text-muted-foreground first-letter:uppercase">{c.tipo} · {ETIQUETA_ESTADO_CONSULTA[c.estado]}</span>
                </Link>
              </th>
              <td className={cn(celda, "col-span-2")}>
                <span className={rotulo}>Diagnósticos</span>
                <ul className={cn("space-y-1 leading-snug", c.sinClasificar && "text-muted-foreground", c.sano && "font-medium text-primary")}>
                  {c.dx.map((d,i) => <li key={i}>{d}</li>)}
                </ul>
              </td>
              <td className={celda}><span className={rotulo}>Tratamiento</span><Indicador si={c.tratamiento} /></td>
              <td className={celda}><span className={rotulo}>Reposo médico</span><Indicador si={!!c.reposos.length} />
                {c.reposos.map((r,i) => <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground" key={i}>{r}</span>)}
              </td>
              <td className={celda}><span className={rotulo}>Procedimientos</span>
                {c.procedimientos.length ? c.procedimientos.join(" · ") : <Indicador si={false} />}
              </td>
              <td className={celda}><span className={rotulo}>Aptitud</span>
                {c.aptitud && c.resultado ? <span className={cn("inline-block rounded-full px-2 py-1 text-xs font-medium", ESTILO_APTITUD[c.aptitud])}>{c.resultado}</span>
                  : <span className="text-muted-foreground">Sin dictamen</span>}
              </td>
              <td className={cn(celda, "col-span-full")}>
                <div className="flex flex-wrap items-center gap-1">
                  {c.original && <Link prefetch={false} target="_blank" rel="noopener noreferrer"
                    className={accion} href={rutaFirmada(c.id, c.original.id, !!c.original.fotos)}>
                    <FileCheck2 className="size-4 shrink-0" />{c.original.anterior ? "Original anterior" : "Ver firmado"}{c.original.fotos ? " + fotos" : ""}
                  </Link>}
                  {c.permiteFirma && (!c.original || c.original.anterior) &&
                    <Link prefetch={false} className={accion} href={c.estado === "firmada" ? rutaCierreFirma(c.id) : "/atencion/" + c.id}
                      aria-label={(c.estado === "firmada" ? "Firmar con el trabajador" : "Revisar y firmar la consulta") + " del " + corta(c.fecha)}>
                      <PenLine className="size-4" />{c.estado === "firmada" ? "Firmar" : "Revisar y firmar"}
                    </Link>}
                  <MenuImprimir consultaId={c.id} aptitud={!!c.aptitud} reposo={!!c.reposos.length} tratamiento={c.tratamiento}
                    preoperatoria={/preoper/i.test(c.motivo)} compacto />
                  {programar && <MenuProximaEvaluacion consultaId={c.id} paciente={programar} />}
                </div>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>}
    {filas.length > 0 && <p className="text-xs text-muted-foreground">«No consta» indica que no hay registro en esa consulta. Abre la evaluación para revisar el detalle. La firma del trabajador corresponde al ejemplar que aceptó.</p>}
  </section>;
}

import { FileCheck2, Images } from "lucide-react";
import { ZONA } from "@/lib/fecha";
import { rutaFirmada, type CopiaFirmada } from "@/lib/reimpresion";

export function Reimpresion({ copias, consulta, revision, enEditor = false }: {
  copias: CopiaFirmada[] | null; consulta: string; revision: number; enEditor?: boolean;
}) {
  if (!copias) return <p role="status" className="mx-auto mb-3 max-w-[216mm] rounded-lg border bg-card p-4 text-sm text-card-foreground print:hidden">
    No pudimos verificar los originales. Vuelve a cargar la consulta antes de pedir otra firma.
  </p>;
  if (!copias.length) return null;
  function fila(c: CopiaFirmada) {
    const conjunto = c.alcance.includes(" · ");
    const fecha = new Intl.DateTimeFormat("es-VE", { timeZone: ZONA, dateStyle: "short", timeStyle: "short" }).format(new Date(c.creada));
    const original = rutaFirmada(consulta, c.id);
    const boton = "inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-lg border border-primary px-3 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2";
    return <div className="min-w-0 space-y-2" key={c.id}>
      <p className="font-semibold">Revisión {c.revision}{c.anterior ? " · Anterior" : " · Actual"} <span className="font-normal text-muted-foreground"> · Archivada el {fecha}</span></p>
      <p className="break-words">{c.alcance}</p>
      {c.anterior && <p>La firma corresponde a la revisión {c.revision}. Los cambios de la revisión {revision} requieren otra firma.</p>}
      {conjunto && <p className="text-xs font-medium">Conjunto clínico privado. Comprueba las hojas antes de imprimir.</p>}
      <div className="flex flex-wrap gap-2">
        <a href={original} target="_blank" rel="noopener noreferrer" className={boton + (c.fotos ? " text-primary" : " bg-primary text-primary-foreground")}>
          <FileCheck2 className="size-4 shrink-0" />{enEditor && c.tipo === "atencion" ? "Abrir Constancia de atención médica (individual)" : "Reimprimir original firmado"}
        </a>
        {c.fotos > 0 && <a href={rutaFirmada(consulta, c.id, true)} target="_blank" rel="noopener noreferrer" className={boton + " bg-primary text-primary-foreground"}>
          <Images className="size-4 shrink-0" />Original con {c.fotos === 1 ? "1 foto posterior" : c.fotos + " fotos posteriores"}
        </a>}
      </div>
      {c.fotos > 0 && <p className="text-xs text-muted-foreground">Las fotos nuevas se añaden al final en un anexo separado de las hojas firmadas.</p>}
    </div>;
  }
  return <aside id="originales-firmados" className="mx-auto mb-3 w-full max-w-[216mm] space-y-3 rounded-xl border border-primary/40 bg-card p-4 text-sm text-card-foreground print:hidden">
    <h2 className="flex items-center gap-2 text-base font-semibold"><FileCheck2 className="size-5 shrink-0 text-primary" />Firma del trabajador</h2>
    {fila(copias[0])}
    {copias.length > 1 && <details>
      <summary className="cursor-pointer py-2 font-semibold text-primary">Ver otros originales ({copias.length - 1})</summary>
      {copias.slice(1).map(c => <div key={c.id} className="border-t py-3">{fila(c)}</div>)}
    </details>}
    {!enEditor && <p className="border-t pt-2 text-xs">«Imprimir vista actual» genera otra copia con lo que ves debajo. Para conservar la firma archivada, elige un original.</p>}
  </aside>;
}

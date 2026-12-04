"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleHelp, FileDown, FolderOpen, Loader2, Printer, SquareArrowOutUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { enEscritorio, guardarPdf, imprimirPagina, mostrarPdf } from "@/lib/escritorio";
import { ANEXOS_LISTOS } from "./anexos";
import { EnviarInforme, type EnvioInforme } from "./enviar-informe";
import { EnviarTrabajador } from "./enviar-trabajador";
import type { DocTrabajador } from "@/lib/whatsapp-trabajador";
import { ahora } from "@/lib/fecha";
import { CampoFechaImpresion, fechaArchivo, useFechaImpresion } from "./fecha-impresion";

const AYUDA_PDF = "Para guardarlo como archivo, en «Destino» elige «Guardar como PDF». Desmarca «Encabezados y pies de página».";
const hoy = () => new Date(ahora()).toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit", year: "numeric" }).replaceAll("/", "-");

// En la web: el diálogo del navegador (imprimir o «Guardar como PDF»). En zamorApp Escritorio: «Imprimir» abre
// el diálogo de impresoras de Windows y «Guardar PDF» pregunta dónde guardar (Documentos\zamorApp\Informes).
// esperarAnexos: los botones se habilitan cuando los exámenes escaneados terminan de dibujarse (si no, saldrían en blanco).
// trabajador: documento personal que también sale al celular del trabajador por WhatsApp (enlace de 7 días)
export function BarraImpresion({ volver, titulo, bloqueado, esperarAnexos, envio, trabajador, siguiente, alImprimir, ocultarFecha, imprimirDesdePdf, bloqueoPdf }: { volver: string; titulo: string; bloqueado?: boolean; esperarAnexos?: boolean; envio?: EnvioInforme | null; trabajador?: { consultaId: string; tipo: DocTrabajador; version?: number; servicio: string } | null; siguiente?: React.ReactNode; alImprimir?: () => void; ocultarFecha?: boolean; imprimirDesdePdf?: boolean; bloqueoPdf?: string }) {
  const [escritorio, setEscritorio] = useState(false);
  const fechaElegida = useFechaImpresion();
  const [ocupado, setOcupado] = useState<"imprimir" | "pdf" | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [preparando, setPreparando] = useState(Boolean(esperarAnexos));
  useEffect(() => setEscritorio(enEscritorio()), []);
  useEffect(() => {
    if (!esperarAnexos) return;
    const listo = () => setPreparando(false);
    window.addEventListener(ANEXOS_LISTOS, listo);
    return () => window.removeEventListener(ANEXOS_LISTOS, listo);
  }, [esperarAnexos]);

  const hacer = async (que: "imprimir" | "pdf") => {
    setError("");
    setOcupado(que);
    try {
      // alImprimir: el escritorio imprime sin el evento «afterprint» del navegador; se avisa aquí al terminar
      if (que === "imprimir" && (!escritorio || !imprimirDesdePdf)) { await imprimirPagina(); alImprimir?.(); }
      else {
        const ruta = await guardarPdf(`${titulo} ${!ocultarFecha && fechaElegida ? fechaArchivo(fechaElegida) : hoy()}`);
        if (ruta) {
          setGuardado(ruta);
          if (que === "imprimir") await mostrarPdf(ruta, true);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };
  const ver = (abrir: boolean) => guardado && mostrarPdf(guardado, abrir).catch((e: Error) => setError(e.message));
  const inactivo = bloqueado || preparando || !!ocupado;

  return (
    <div className="sticky top-0 z-10 mb-6 border-b bg-background/90 px-4 py-3 backdrop-blur print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" asChild><Link href={volver}><ArrowLeft /> Volver</Link></Button>
        <span className="min-w-0 flex-1 truncate font-medium">{titulo}</span>
        {!ocultarFecha && <CampoFechaImpresion />}
        {envio && <EnviarInforme {...envio} />}
        {trabajador && !bloqueado && <EnviarTrabajador {...trabajador} />}
        {escritorio ? (
          <div className="flex gap-2">
            <Button variant="outline" disabled={inactivo || !!bloqueoPdf} onClick={() => hacer("pdf")} data-accion="guardar-pdf">
              {ocupado === "pdf" ? <Loader2 className="animate-spin" /> : <FileDown />} Guardar PDF
            </Button>
            <Button disabled={inactivo || (imprimirDesdePdf && !!bloqueoPdf)} onClick={() => hacer("imprimir")} data-accion="imprimir">
              {ocupado === "imprimir" || preparando ? <Loader2 className="animate-spin" /> : <Printer />} {preparando ? "Preparando anexos…" : imprimirDesdePdf ? "Abrir PDF para imprimir" : "Imprimir"}
            </Button>
          </div>
        ) : (
          <>
            <span className={cn("hidden text-xs text-muted-foreground", siguiente ? "min-[1700px]:inline" : "2xl:inline")}>{AYUDA_PDF}</span>
            {/* Por debajo de 2xl la ayuda va en el «?» (Cesar trabaja a 1366) */}
            <span tabIndex={0} title={AYUDA_PDF} aria-label={AYUDA_PDF} className={cn("grid size-9 place-items-center rounded-md text-muted-foreground hover:text-foreground max-sm:size-11", siguiente ? "min-[1700px]:hidden" : "2xl:hidden")}>
              <CircleHelp className="size-4" aria-hidden />
            </span>
            <Button disabled={inactivo} onClick={() => hacer("imprimir")}>
              {preparando ? <Loader2 className="animate-spin" /> : <Printer />} {preparando ? "Preparando anexos…" : "Imprimir o guardar PDF"}
            </Button>
          </>
        )}
        {siguiente}
      </div>
      {escritorio && bloqueoPdf && <p role="status" className="mt-2 text-sm text-muted-foreground">{bloqueoPdf}</p>}
      {guardado && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-ok/10 px-3 py-1.5 text-sm" role="status" data-estado="pdf-guardado">
          <span className="min-w-0 flex-1 break-all">PDF guardado en <span className="font-mono text-xs">{guardado}</span></span>
          <Button size="sm" variant="ghost" onClick={() => ver(true)}><SquareArrowOutUpRight /> Abrir</Button>
          <Button size="sm" variant="ghost" onClick={() => ver(false)}><FolderOpen /> Ver en la carpeta</Button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-destructive" role="alert" data-estado="error">{error}</p>}
    </div>
  );
}

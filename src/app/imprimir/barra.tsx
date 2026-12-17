"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleHelp, FileDown, FolderOpen, Loader2, Printer, SquareArrowOutUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { enEscritorio, guardarPdf, imprimirPagina, imprimirTalonario, listarImpresorasTalonario, mostrarPdf } from "@/lib/escritorio";
import { ANEXOS_LISTOS } from "./anexos";
import { EnviarInforme, type EnvioInforme } from "./enviar-informe";
import { EnviarTrabajador } from "./enviar-trabajador";
import type { DocTrabajador } from "@/lib/whatsapp-trabajador";
import { ahora } from "@/lib/fecha";
import { MAX_COPIAS_TALONARIO } from "@/lib/talonario";
import { CampoFechaImpresion, fechaArchivo, useFechaImpresion } from "./fecha-impresion";

const AYUDA_PDF = "Para guardarlo como archivo, en «Destino» elige «Guardar como PDF». Desmarca «Encabezados y pies de página».";
const hoy = () => new Date(ahora()).toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit", year: "numeric" }).replaceAll("/", "-");

type AnexoFirma = { tipo: string; titulo: string };

// Conservar las hojas originales en pantalla y en la huella de la firma. El
// archivo clínico de /api/pdf abre otra vista sin elegir una copia individual.
function filtroCopia(salida: string, anexos: AnexoFirma[]) {
  if (!anexos.length || !salida || salida === "todo") return "";
  if (salida === "informe") return ".hoja";
  if (!/^[a-z-]+$/.test(salida) || !anexos.some(a => a.tipo === salida)) return ":not(*)";
  return `section[data-firma-anexo="${salida}"]`;
}

function comprobarCopia(barra: HTMLDivElement | null, salida: string, anexos: AnexoFirma[]) {
  const raiz = barra?.parentElement;
  if (!barra || !raiz || !salida) throw Error("Elige el documento que quieres imprimir o guardar.");
  const informes = raiz.querySelectorAll(":scope > .hoja");
  const piezas = Array.from(raiz.querySelectorAll<HTMLElement>(":scope > section[data-firma-anexo]"));
  const completo = salida === "todo";
  const pedidos = completo ? anexos : anexos.filter(a => a.tipo === salida);
  if ((!completo && salida !== "informe" && pedidos.length !== 1) ||
      (!completo && (barra.dataset.copiaIndividual !== salida || !barra.querySelector<HTMLStyleElement>("style[media=print]")?.sheet?.cssRules.length)) ||
      ((completo || salida === "informe") && (informes.length !== 1 || !informes[0].querySelector("[data-firma-trabajador]"))) ||
      (completo && piezas.length !== anexos.length) ||
      pedidos.some(a => {
        const copias = piezas.filter(p => p.dataset.firmaAnexo === a.tipo);
        return copias.length !== 1 || copias[0].dataset.tituloFirma !== a.titulo ||
          !copias[0].querySelector(".hoja [data-firma-trabajador]");
      })) {
    throw Error("No se pudo verificar la copia elegida. Revisa los documentos antes de volver a intentarlo.");
  }
}

// En la web: el diálogo del navegador (imprimir o «Guardar como PDF»). En zamorApp Escritorio: «Imprimir» abre
// el diálogo de impresoras de Windows y «Guardar PDF» pregunta dónde guardar (Documentos\zamorApp\Informes).
// esperarAnexos: los botones se habilitan cuando los exámenes escaneados terminan de dibujarse (si no, saldrían en blanco).
// trabajador: documento personal que también sale al celular del trabajador por WhatsApp (enlace de 7 días)
export function BarraImpresion({ volver, titulo, bloqueado, esperarAnexos, envio, trabajador, siguiente, alImprimir, ocultarFecha, talonarioDirecto, bloqueoPdf, anexosFirma = [], tieneOriginal = false }: { tieneOriginal?: boolean; volver: string; titulo: string; bloqueado?: boolean; esperarAnexos?: boolean; envio?: EnvioInforme | null; trabajador?: { consultaId: string; tipo: DocTrabajador; version?: number; servicio: string } | null; siguiente?: React.ReactNode; alImprimir?: () => void; ocultarFecha?: boolean; talonarioDirecto?: boolean; bloqueoPdf?: string; anexosFirma?: AnexoFirma[] }) {
  const barra = useRef<HTMLDivElement>(null);
  const [salida, setSalida] = useState("");
  const conjunto = anexosFirma.length > 0;
  const anexo = anexosFirma.find(a => a.tipo === salida);
  const filtro = filtroCopia(salida, anexosFirma);
  const [escritorio, setEscritorio] = useState(false);
  const fechaElegida = useFechaImpresion();
  const [ocupado, setOcupado] = useState<"imprimir" | "pdf" | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [impresoras, setImpresoras] = useState<string[] | null>(null);
  const [impresora, setImpresora] = useState("");
  const [copias, setCopias] = useState("1");
  const [trabajo, setTrabajo] = useState<{ id: number; copias: number } | null>(null);
  const cantidad = Number(copias);
  const copiasValidas = /^[0-9]+$/.test(copias) && cantidad >= 1 && cantidad <= MAX_COPIAS_TALONARIO;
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
      if (document.querySelector("[data-consentimiento-pendiente]")) {
        throw Error("Revisa el profesional y el texto del consentimiento o desmarca su inclusión antes de imprimir o guardar el PDF.");
      }
      const material = Array.from(document.querySelectorAll<HTMLImageElement>(".hoja img[data-archivo-clinico]"));
      if (material.length) {
        try { await Promise.all(material.map(i => i.decode())); }
        catch { throw Error("Falta una fotografía o el consentimiento. Vuelve a cargar el informe antes de imprimir."); }
      }
      if (conjunto) comprobarCopia(barra.current, salida, anexosFirma);
      // alImprimir: el escritorio imprime sin el evento «afterprint» del navegador; se avisa aquí al terminar
      if (que === "imprimir" && escritorio && talonarioDirecto) {
        setTrabajo(null);
        setCopias("1");
        const distintas = await listarImpresorasTalonario();
        if (!distintas.length) throw new Error("Windows no tiene impresoras instaladas.");
        let anterior = "";
        try { anterior = localStorage.getItem("zamorapp.talonario.impresora") ?? ""; } catch {}
        setImpresora(distintas.includes(anterior) ? anterior : "");
        setImpresoras(distintas);
      } else if (que === "imprimir") {
        await imprimirPagina();
        alImprimir?.();
      } else {
        const pieza = anexo?.titulo ?? (salida === "todo" ? "Conjunto clínico completo" : "Informe médico");
        const nombre = conjunto ? [pieza, ...titulo.split(" · ").slice(1)].join(" · ") : titulo;
        const ruta = await guardarPdf(`${nombre} ${!ocultarFecha && fechaElegida ? fechaArchivo(fechaElegida) : hoy()}`);
        if (ruta) setGuardado(ruta);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };
  const ver = (abrir: boolean) => guardado && mostrarPdf(guardado, abrir).catch((e: Error) => setError(e.message));
  const inactivo = bloqueado || preparando || !!ocupado || (conjunto && (!salida || filtro === ":not(*)"));
  const enviarDirecto = async () => {
    if (inactivo || bloqueoPdf || !copiasValidas || !impresora || !impresoras?.includes(impresora)) return;
    setOcupado("imprimir");
    setError("");
    setTrabajo(null);
    try {
      const id = await imprimirTalonario(impresora, cantidad);
      try { localStorage.setItem("zamorapp.talonario.impresora", impresora); } catch {}
      setTrabajo({ id, copias: cantidad });
      setImpresoras(null);
      alImprimir?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div ref={barra} data-copia-individual={filtro ? salida : undefined} className="sticky top-0 z-10 mb-6 border-b bg-background/90 px-4 py-3 backdrop-blur print:hidden">
      {filtro && <style media="print">{`
        [data-copia-individual] ~ :not(${filtro}) { display: none !important; }
        [data-copia-individual] ~ .hoja { break-after: auto; }
      `}</style>}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" asChild><Link href={volver}><ArrowLeft /> Volver</Link></Button>
        <span className="min-w-0 flex-1 truncate font-medium">{titulo}</span>
        {!ocultarFecha && <CampoFechaImpresion />}
        {conjunto && <label className="grid min-w-0 max-w-full gap-1 text-xs font-medium">
          Copia para imprimir o guardar
          <select data-salida-firma="" value={salida} disabled={!!ocupado}
            className="h-10 min-w-0 max-w-full rounded-md border bg-background px-2 text-sm"
            onChange={e => { setSalida(e.currentTarget.value); setGuardado(null); setError(""); }}>
            <option value="" disabled>Elige una copia</option>
            <option value="informe">Solo el informe médico</option>
            {anexosFirma.map(a => <option key={a.tipo} value={a.tipo}>Solo · {a.titulo}</option>)}
            <option value="todo">Conjunto completo · Uso clínico privado</option>
          </select>
        </label>}
        {tieneOriginal && <a className="inline-flex min-h-10 items-center rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground"
          href="#originales-firmados" onClick={e => {
            e.preventDefault();
            document.getElementById("originales-firmados")?.scrollIntoView({ block: "center" });
          }}>Ver originales firmados</a>}
        {envio && <EnviarInforme {...envio} />}
        {trabajador && !bloqueado && <EnviarTrabajador {...trabajador} />}
        {escritorio ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={inactivo || !!bloqueoPdf} onClick={() => hacer("pdf")} data-accion="guardar-pdf">
              {ocupado === "pdf" ? <Loader2 className="animate-spin" /> : <FileDown />} {tieneOriginal ? "Guardar vista actual" : "Guardar PDF"}
            </Button>
            <Button disabled={inactivo || (talonarioDirecto && (!!bloqueoPdf || !!impresoras))} onClick={() => hacer("imprimir")} data-accion="imprimir">
              {ocupado === "imprimir" || preparando ? <Loader2 className="animate-spin" /> : <Printer />} {preparando ? "Preparando anexos…" : tieneOriginal ? "Imprimir vista actual" : "Imprimir"}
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
              {preparando ? <Loader2 className="animate-spin" /> : <Printer />} {preparando ? "Preparando anexos…" : tieneOriginal ? "Imprimir vista actual" : "Imprimir o guardar PDF"}
            </Button>
          </>
        )}
        {siguiente}
      </div>
      {conjunto && <p role="status" className="mt-2 text-sm">
        {anexo ? `Solo se incluirá «${anexo.titulo}». Quedan fuera el informe principal, su consentimiento y los demás anexos.`
          : salida === "todo" ? "Incluye el informe médico y todos los anexos. Contiene información clínica privada."
          : salida === "informe" ? "Se imprimirá solo el informe médico, con su contenido clínico y sin anexos."
          : "Elige una copia antes de imprimir. Sin selección, el menú del navegador imprime todo el conjunto clínico."}
      </p>}
      {escritorio && bloqueoPdf && <p role="status" className="mt-2 text-sm text-muted-foreground">{bloqueoPdf}</p>}
      {escritorio && talonarioDirecto && impresoras && (
        <div className="mt-2 flex flex-wrap items-end gap-2 rounded-md border p-3">
          <label className="grid min-w-52 flex-1 gap-1 text-sm">Impresora
            <select value={impresora} disabled={!!ocupado} onChange={(e) => setImpresora(e.currentTarget.value)} className="h-9 w-full rounded-md border bg-background px-2">
              <option value="">Selecciona una impresora de Windows</option>
              {impresoras.map((nombre) => <option key={nombre}>{nombre}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Copias
            <input type="number" inputMode="numeric" min={1} max={MAX_COPIAS_TALONARIO} step={1} value={copias} disabled={!!ocupado}
              aria-invalid={!copiasValidas} onChange={(e) => setCopias(e.currentTarget.value)} className="h-9 w-24 rounded-md border bg-background px-2" />
          </label>
          <Button variant="outline" disabled={!!ocupado} onClick={() => { setImpresoras(null); setError(""); }}>Cancelar</Button>
          <Button disabled={inactivo || !impresora || !!bloqueoPdf || !copiasValidas} onClick={enviarDirecto}>Enviar a impresora</Button>
          <p className="basis-full text-xs text-muted-foreground">A4 vertical al 100 %. Carga el talonario por el lado largo. {copiasValidas ? "La cantidad incluye la primera hoja." : `Introduce de 1 a ${MAX_COPIAS_TALONARIO} copias.`}</p>
        </div>
      )}
      {trabajo && <p role="status" className="mt-2 text-sm">Windows recibió el trabajo {trabajo.id} de {trabajo.copias} {trabajo.copias === 1 ? "hoja" : "hojas"}. Comprueba la salida en la impresora.</p>}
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

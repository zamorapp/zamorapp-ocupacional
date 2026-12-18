"use client";

import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Check, Paperclip } from "lucide-react";
import { FirmaEnDocumento } from "@/components/firma/documento";
import { corta, indicesClinicos } from "@/lib/historia-clinica";
import { BarraImpresion } from "../barra";
import { Hoja } from "../componentes";
import { cargarAnexos, type AnexoPeriodo, type PaginaAnexa } from "./anexos";

const ConRecepcion = createContext(true);
export function RecepcionOpcional({ children }: { children: ReactNode }) {
  return useContext(ConRecepcion) ? children : null;
}

const Revisadas = createContext<readonly number[]>([]);
export function ValorRevisado({ posicion, previo, resultado }: { posicion: number; previo: string; resultado: string }) {
  return useContext(Revisadas).includes(posicion) ? resultado : previo;
}

type Props = {
  children: ReactNode; filtros: ReactNode; archivos: AnexoPeriodo[]; firma: ComponentProps<typeof FirmaEnDocumento>;
  profesional: string; conFirma: boolean;
  porRevisar: { posicion: number; fecha: string; motivo: string }[];
};

// Se monta un panel nuevo al cambiar el período. Antes de la revisión no
// se imprime el resumen ni se activa el área de firma del trabajador.
export function PanelPeriodo({ children, filtros, archivos, firma, profesional, conFirma, porRevisar }: Props) {
  const [paginas, mostrar] = useState<PaginaAnexa[] | null>(null);
  const [error, informar] = useState(false);
  const [incluir, elegirFirma] = useState(true);
  const [confirmado, confirmar] = useState(false);
  const [cambio, modificar] = useState(false);
  const [sanas, revisar] = useState<number[]>([]);
  const marca = useRef<HTMLDivElement>(null);
  const listo = paginas !== null && !error && !cambio;
  const emitir = confirmado && listo;
  useEffect(() => {
    const abortar = new AbortController(), urls: string[] = [];
    void cargarAnexos(archivos, abortar.signal, blob => {
      const src = URL.createObjectURL(blob);
      urls.push(src);
      return src;
    }).then(p => { if (!abortar.signal.aborted) mostrar(p); })
      .catch(() => { if (!abortar.signal.aborted) informar(true); });
    return () => { abortar.abort(); urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [archivos]);
  useEffect(() => {
    const ref = marca.current;
    if (!ref || !listo) return;
    const restaurar = (e: Event) => {
      const elegidas: unknown = (e as CustomEvent).detail;
      if (!navigator.webdriver || !indicesClinicos(elegidas) || elegidas.some(i => !porRevisar.some(r => r.posicion === i))) return;
      elegirFirma(true);
      revisar(elegidas);
      confirmar(true);
    };
    ref.addEventListener("ejemplar-periodo", restaurar);
    ref.dataset.periodoPreparado = "si";
    return () => { ref.removeEventListener("ejemplar-periodo", restaurar); delete ref.dataset.periodoPreparado; };
  }, [listo, porRevisar]);

  return <div data-periodo="" data-emite={emitir ? "si" : "no"} className="min-h-dvh bg-neutral-100 print:bg-white">
    <BarraImpresion titulo={firma.titulo} volver={"/pacientes/" + firma.trabajador} ocultarFecha bloqueado={!emitir} />
    <div ref={marca} className="mx-auto mb-3 max-w-[216mm] space-y-3 rounded-xl border bg-white p-4 text-sm print:hidden">
      <fieldset disabled={confirmado} onChange={() => modificar(true)}>{filtros}</fieldset>
      {error ? <p role="alert" className="font-semibold text-red-800">No se pudo cargar el conjunto completo. Revisa los archivos y actualiza la vista. No se ha impreso ni firmado.</p>
        : cambio ? <p role="status" className="font-semibold text-amber-900">Hay cambios sin aplicar. Actualiza la vista para revisar la nueva selección.</p>
        : !paginas ? <p role="status">Comprobando las páginas de los anexos…</p>
        : <div className="space-y-2 border-t pt-3">
          <p className="flex items-center gap-2 font-semibold"><Paperclip className="size-4" />{archivos.length ?
            "Archivos comprobados · " + archivos.length + " · Hojas de anexos · " + paginas.length : "Sin anexos seleccionados"}</p>
          {porRevisar.length > 0 && !confirmado && <details className="rounded-lg border bg-neutral-50 px-3 py-2">
            <summary className="cursor-pointer font-medium">Atenciones sin diagnóstico registrado ({porRevisar.length})</summary>
            <p className="my-2">Marca «Adulto sano» únicamente si lo confirmas al revisar esa evaluación. Se usará en este documento y se conservará la historia original.</p>
            {porRevisar.map(r => <label key={r.posicion} className="flex min-h-11 items-center gap-2 border-t py-1">
              <input type="checkbox" checked={sanas.includes(r.posicion)} className="size-5 shrink-0"
                onChange={e => revisar(e.currentTarget.checked ? [...sanas, r.posicion].sort((a,b) => a-b) : sanas.filter(i => i !== r.posicion))} />
              <span>{r.posicion}. {corta(r.fecha)} · {r.motivo} · <b>Adulto sano</b></span>
            </label>)}
          </details>}
          <fieldset disabled={confirmado} className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-slate-900">
            <legend className="px-1 font-semibold">Firma del trabajador</legend>
            <div className="flex flex-wrap gap-x-6">
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" className="size-5 accent-teal-800" name="recepcion" checked={incluir} onChange={() => elegirFirma(true)} />
                Con firma del trabajador
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" className="size-5 accent-teal-800" name="recepcion" checked={!incluir} onChange={() => elegirFirma(false)} />
                Solo firma médica
              </label>
            </div>
            <p aria-live="polite" className="text-sm">{!incluir
              ? "El documento se imprimirá sin la línea del trabajador ni la constancia de recepción."
              : conFirma ? "Tras tu revisión, el trabajador podrá firmar este ejemplar en el celular o en papel."
              : "Se incluirá un espacio para que el trabajador firme en papel."}</p>
          </fieldset>
          {!confirmado ? <>
            <p>Revisa la identificación, el período, los diagnósticos y todos los anexos. Emitirá el documento {profesional}.
              {!conFirma && " No hay firma digital activa en tu perfil. Deberás firmar a mano."}</p>
            <button type="button" onClick={() => confirmar(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-800 px-4 font-semibold text-white">
              <Check className="size-4" />{conFirma ? "Revisé el documento y aplico mi firma" : "Revisé el documento para firmar en papel"}
            </button>
          </> : <p role="status">Revisión confirmada. Puedes imprimir o guardar el PDF.{incluir && conFirma && " Si lo requiere, el trabajador puede firmar este ejemplar."}
            {" "}Para preparar otra versión, guarda primero la actual y vuelve a la ficha.</p>}
        </div>}
    </div>
    {emitir && incluir && conFirma && <FirmaEnDocumento {...firma} revisadas={sanas} />}
    <style>{`
      [data-periodo][data-emite="no"] [data-prueba="firma-medico"] img {visibility:hidden}
      @media print {
        [data-periodo][data-emite="no"] .hoja {display:none!important}
        .doc-periodo {display:block!important; min-height:0!important}
        .doc-periodo dl div {break-inside:avoid}
      }
    `}</style>
    <ConRecepcion.Provider value={incluir}><Revisadas.Provider value={sanas}>{children}</Revisadas.Provider></ConRecepcion.Provider>
    {paginas?.map((pagina, i) => <Hoja key={i} ajustar={false}>
      <header className="mb-2 flex items-center justify-between border-b border-doc-linea pb-2 text-doc-acento">
        <div><b>{firma.titulo}</b><p className="text-[10.5px]">{firma.nombre}</p></div>
        <b>Anexos · {i + 1} / {paginas.length}</b>
      </header>
      {pagina.imagenes.map(img => <figure key={img.archivo + "-" + img.pagina} className="mb-3 break-inside-avoid">
        <figcaption className="my-1 text-[10.5px] font-semibold">
          Archivo {img.archivo} · Atención del {corta(img.dia)}{pagina.pdf ? " · Página " + img.pagina + " de " + img.total : " · Fotografía"}
        </figcaption>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.src} alt={"Archivo " + img.archivo + ", hoja " + img.pagina} data-archivo-clinico={img.huella}
          className={pagina.pdf ? "h-[209mm] w-full object-contain" : "h-[97mm] w-full object-contain"}
          onError={() => informar(true)} />
      </figure>)}
      <footer className="mt-auto border-t border-doc-linea pt-1 text-[10px] text-doc-tenue">Archivo complementario · Uso clínico confidencial</footer>
    </Hoja>)}
  </div>;
}

import type { MaterialInforme } from "@/lib/material-informe";
import { FotosConsulta } from "./fotos-consulta";
import { ConsentimientoConsulta } from "./material-consulta";
import { Check } from "lucide-react";
import { sinRepetidas } from "@/lib/recomendaciones-categorias";
import { motivoReposoImpreso } from "@/lib/reposo-motivo";
import { leerProcedimientos } from "@/lib/procedimientos-consulta";
import { Fragment } from "react";
import type { AjustesDocumentos, DatosDocumento, OpcionImpresion } from "@/lib/documentos";
import { textoResultado } from "@/lib/paraclinicos";
import { estadoFila, interpretarEspiro, movimiento, normalizarMedicion, ordenarFilas, relacionCalculada } from "@/lib/mediciones";
import { faltantesRecipe } from "@/lib/documentos";
import { nombreConConcentracion } from "@/lib/recipe";
import { clasificarImc, ETIQUETA_ORIGEN, imc, resumenAntecedentes, type DatosConsulta, type FilaExamen } from "@/lib/consultas-tipos";
import { resumenHabitos } from "@/lib/habitos";
import { CERTIFICACION_TRABAJADOR, NOTA_CERTIFICADO_SACS, NOTA_IDONEIDAD, NOTA_PREEMPLEO_VIH } from "@/lib/mensajes";
import { frasesCondicion } from "@/lib/condicion";
import type { Aptitud } from "@/lib/pacientes";
import { sumarDias } from "@/lib/fecha";
import { edadEnConsulta } from "@/lib/historia-clinica";
import { sinCodigo, textoDiagnostico } from "@/lib/diagnostico-texto";
import { CERTIFICACION_PARTICULAR, esParticular } from "@/lib/particulares";
import { recomendacionesLaborales } from "@/lib/whatsapp-trabajador";
import {
  Bloque, BloqueRiesgos, CasillaSello, DatosPaciente, Ficha, fechaCorta, fechaLarga, FirmaMedico, Firmas, FirmaTrabajador, folio, Hoja, hora12, imagenesMedico, Lista, Membrete, Pie, Titulo, Veredicto,
} from "./componentes";

import { rotuloAptitud } from "@/lib/aptitud-contexto";

export function etiquetasAptitud(palabra = "Elegible", motivo?: { nombre?: string | null; codigo?: string | null } | null): Record<Aptitud, string> {
  const neg = palabra === "Elegible" ? "No elegible" : `No ${palabra.toLowerCase()}`;
  return {
    elegible: rotuloAptitud(palabra, "elegible", motivo),
    elegible_con_restricciones: rotuloAptitud(`${palabra} con restricciones`, "elegible_con_restricciones", motivo),
    no_elegible: rotuloAptitud(neg, "no_elegible", motivo),
    espera_resultados: "Espera resultados de exámenes",
    diferido: "Diferido",
  };
}
const TONO_APTITUD: Record<Aptitud, "ok" | "aviso" | "alerta" | "neutro"> = {
  elegible: "ok", elegible_con_restricciones: "aviso", no_elegible: "alerta", espera_resultados: "neutro", diferido: "neutro",
};
export const COLOR_APTITUD: Record<Aptitud, string> = {
  elegible: "text-[#1d7a46]", elegible_con_restricciones: "text-[#7a5300]", no_elegible: "text-[#b42318]", espera_resultados: "text-doc-acento", diferido: "text-doc-acento",
};

const alteradosDe = (c: DatosConsulta) => [...c.examenFuncional, ...c.examenFisico].filter((x) => x.valor.trim() && x.valor.trim() !== x.normal.trim());

// Solo las copias elegidas para la firma presencial de esta consulta llevan
// acuse de recibo. Los impresos destinados a terceros se generan por separado.
type HojaDeConsulta = { d: DatosDocumento; firmaConjunto?: boolean };

// En el reposo y el récipe la identificación ya está en cada mitad de la hoja.
function RecibidoCompacto({ texto }: { texto: string }) {
  return (
    <div className="w-36 shrink-0 break-inside-avoid text-center">
      <div data-firma-trabajador="" className="doc-area-firma mb-1 h-10 border-b border-[#15201e]" />
      <div className="text-[10px] font-bold text-doc-acento">{texto}</div>
    </div>
  );
}

// Una sola hoja por defecto. La copia para el servicio médico (como en el Integral) se agrega al imprimir o queda fija en Configuración.
// soloOriginal: lo que se envía a la empresa por correo (la copia queda en el servicio).
export function Constancia({ d, soloOriginal, firmaConjunto }: HojaDeConsulta & { soloOriginal?: boolean }) {
  if (soloOriginal) return <CuerpoConstancia d={d} copia="Original · Recursos humanos" />;
  if (!d.copia) return <CuerpoConstancia d={d} firmaConjunto={firmaConjunto} />;
  return (
    <>
      <CuerpoConstancia d={d} firmaConjunto={firmaConjunto} copia="Original · Recursos humanos" />
      <CuerpoConstancia d={d} firmaConjunto={firmaConjunto} copia="Copia · Servicio médico" />
    </>
  );
}

function CuerpoConstancia({ d, copia, firmaConjunto }: HojaDeConsulta & { copia?: string }) {
  const a = d.org.ajustes;
  const etiquetas = etiquetasAptitud(a.palabra_aptitud, d.motivo);
  const apt = d.datos.aptitud;
  const clase = apt.clasificacion || null;
  return (
    <Hoja className="doc-hoja-compacta print:block">
      <Membrete d={d} />
      <Titulo d={d} prefijo="CA" copia={copia} sub={d.motivo?.nombre ? `Evaluación ${d.motivo.nombre.toLowerCase()}` : null}>{a.titulo_constancia || "Constancia de aptitud"}</Titulo>
      <DatosPaciente d={d} omitirFichaVacia />
      <Bloque titulo="Resultado de la evaluación">
        {clase ? (
          <Veredicto
            tono={TONO_APTITUD[clase]}
            texto={etiquetas[clase]}
            detalle={[apt.vigenteHasta && `Vigente hasta el ${fechaCorta(apt.vigenteHasta)}`, "Según el protocolo de evaluación clínica ocupacional"].filter(Boolean).join(" · ")}
          />
        ) : (
          <p>Sin clasificación de aptitud.</p>
        )}
        {/* Con un resultado elegido, las demás opciones no aplican y no se imprimen (pedido de Cesar, 03-nov);
            sin resultado quedan las casillas en blanco para marcar a mano */}
        {!clase && <div className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[10.5px] text-doc-tenue">
          {(Object.keys(etiquetas) as Aptitud[]).map((k) => (
            <span key={k} className="before:mr-1.5 before:inline-block before:size-2.5 before:rounded-[2px] before:border before:border-[#9aa7a4] before:align-[-1px]">{etiquetas[k]}</span>
          ))}
        </div>}
      </Bloque>
      {apt.limitaciones.length > 0 && !d.sin.includes("limitaciones") && <Bloque titulo="Restricciones">{apt.limitaciones.join(" · ")}</Bloque>}
      {!d.sin.includes("riesgos") && <BloqueRiesgos riesgos={d.trabajador.riesgos} ajustes={a} />}
      {apt.observacion && <Bloque titulo={esParticular(d.empresa) ? "Recomendaciones al paciente" : "Recomendaciones al trabajador"}><Lista texto={apt.observacion} /></Bloque>}
      {/* Una recomendación elegida para los dos sale una sola vez (en la del trabajador, que va primero) */}
      {sinRepetidas(d.datos.recomendacionesEmpresa, apt.observacion).trim() && <Bloque titulo={esParticular(d.empresa) ? "Recomendaciones" : "Recomendaciones a la empresa"}><Lista texto={sinRepetidas(d.datos.recomendacionesEmpresa, apt.observacion)} /></Bloque>}
      {(a.observacion_idoneidad ?? NOTA_IDONEIDAD) && <p className="mt-1 border-l-[3px] border-doc-linea py-1 pl-2.5 text-[10px] text-doc-tenue">{a.observacion_idoneidad ?? NOTA_IDONEIDAD}</p>}
      <div className="doc-cierre mt-auto break-inside-avoid">
        <Firmas compacto>
          {firmaConjunto || a.firma_paciente_constancia ? <FirmaTrabajador d={d} recibido={firmaConjunto} /> : <span />}
          {a.firma_medico_ocupacional !== false && <FirmaMedico d={d} etiqueta="Médico ocupacional" />}
        </Firmas>
        <Pie d={d} compacto />
      </div>
    </Hoja>
  );
}

// Nombre con tildes de la causa y del ente (los de la lista base); un código propio de la organización sale tal cual
const NOMBRES_REPOSO: Record<string, string> = {
  enfermedad_comun: "Enfermedad común", enfermedad_ocupacional: "Enfermedad ocupacional", accidente_comun: "Accidente común",
  accidente_laboral: "Accidente laboral", servicio_medico: "servicio médico", ivss: "IVSS", cdi: "CDI",
};
const nombreReposo = (codigo: string) => NOMBRES_REPOSO[codigo] ?? codigo.replace(/_/g, " ");

function CuerpoReposo({ d, copia, original, firmaConjunto }: HojaDeConsulta & { copia: string; original?: boolean }) {
  const r = d.datos.reposo;
  const dias = Math.round((Date.parse(r.hasta) - Date.parse(r.desde)) / 864e5) + 1;
  const reintegro = sumarDias(r.hasta, 1);
  // Un ajuste antiguo de la organización nunca autoriza un diagnóstico en el original laboral.
  const conDiagnostico = !original;
  const diag = conDiagnostico ? d.datos.diagnosticos.find((x) => x.cie10 === r.cie10) ?? d.datos.diagnosticos[0] : undefined;
  const t = d.trabajador;
  // El motivo es dato clínico (síntomas y examen): nunca en el original que va a RR. HH. ni por correo a la empresa
  // (Analizar, 05-nov). Sale en la copia del servicio médico.
  const conMotivo = d.sin.includes("motivo") ? "" : motivoReposoImpreso(d.datos);
  const motivo = original ? "" : conMotivo;
  // Si la copia lleva motivo, las dos mitades se compactan igual: así caben en una carta y quedan parejas
  const compacto = !!conMotivo;
  return (
    <Hoja media corte={false}>
      <Membrete d={d} compacto />
      <Titulo d={d} prefijo="RP" compacto copia={copia} sub={original ? undefined : nombreReposo(r.causa)}>Reposo médico</Titulo>
      <Ficha celdas={[{ k: "Trabajador", v: t.nombre, ancho: 2, destacada: true }, { k: "Cédula", v: t.cedula }, { k: "Cargo", v: t.cargo }]} />
      {/* Con motivo clínico las fechas se compactan un poco: original y copia siguen en una carta */}
      <div className={`grid grid-cols-4 gap-2.5 ${compacto ? "mb-2" : "mb-3"}`}>
        {[["Desde", fechaCorta(r.desde)], ["Hasta", fechaCorta(r.hasta)], ["Días", String(dias)], ["Reintegro", fechaCorta(reintegro)]].map(([k, v]) => (
          <div key={k} className={`rounded-lg px-3 ${compacto ? "py-1" : "py-2"} ${k === "Días" ? "border-2 border-doc-acento bg-doc-suave" : "border border-doc-linea"}`}>
            <div className="text-[8.5px] font-bold uppercase tracking-[.1em] text-doc-tenue">{k}</div>
            <div className={`font-cifra font-medium ${compacto ? "text-[15px] leading-tight" : "text-[17px]"}`}>{v}</div>
          </div>
        ))}
      </div>
      {/* Diagnóstico al lado de la firma: así original y copia caben en una hoja aun con nombres largos */}
      <Firmas compacto>
        <div data-prueba="texto-reposo" className="min-w-0 flex-1 self-start">
          {/* Por qué se indica (Cesar, 05-nov): junto al diagnóstico, al lado de la firma, donde sobra alto; con el tope
              de MAXIMO_MOTIVO_REPOSO son 3 líneas a lo sumo y original y copia siguen en una carta */}
          {motivo && <p data-prueba="motivo-reposo" className="mb-0.5 text-[12px] leading-tight"><b>Motivo:</b> {motivo}</p>}
          {diag && <p><b>Diagnóstico:</b> {textoDiagnostico(diag.cie10, diag.descripcion)}</p>}
          <p className="text-[10.5px] text-doc-tenue">
            {[`Emitido por: ${nombreReposo(r.ente)}`, r.medicoExterno && `Médico: ${r.medicoExterno}`, r.centroIvss && `Centro IVSS: ${r.centroIvss}`, r.validadoIvss && "Validado por el IVSS"].filter(Boolean).join(" · ")}
          </p>
          {firmaConjunto && <RecibidoCompacto texto="Recibí el reposo" />}
        </div>
        <FirmaMedico d={d} compacto />
      </Firmas>
      <Pie d={d} compacto={compacto} derecha={`Folio ${folio("RP", d.datos.id)}`} />
    </Hoja>
  );
}

export function Reposo({ d, firmaConjunto }: HojaDeConsulta) {
  if (!d.datos.reposo.activo) return <Hoja media><p>Esta consulta no tiene reposo indicado.</p></Hoja>;
  const a = d.org.ajustes;
  // Original y copia en la misma hoja carta, con línea de corte
  return (
    <section data-ajustar="reposo" className="hoja print:break-after-page print:[&>section]:min-h-[117mm]">
      <CuerpoReposo d={d} firmaConjunto={firmaConjunto} original copia={a.reposo_pie_original ?? "Original · RR. HH."} />
      <div className="mx-auto -mt-4 mb-4 flex max-w-[216mm] items-center gap-2 text-[10px] text-neutral-400 before:flex-1 before:border-t before:border-dashed before:border-neutral-400 after:flex-1 after:border-t after:border-dashed after:border-neutral-400 print:my-[1mm]">
        cortar aquí
      </div>
      <CuerpoReposo d={d} firmaConjunto={firmaConjunto} copia={a.reposo_pie_copia ?? "Copia · Servicio médico"} />
    </section>
  );
}

// Informe de la consulta (equivale a la «Consulta médica» del SAME).
// «trabajador»: versión corta que se entrega al paciente, sin aptitud ni datos para la empresa.
// «preoperatorio»: evaluación preoperatoria (riesgo quirúrgico en lugar de aptitud laboral).
export type VarianteInforme = "completo" | "trabajador" | "preoperatorio";
const TITULO_INFORME: Record<VarianteInforme, [string, string]> = {
  completo: ["CM", "Consulta médica"],
  trabajador: ["IT", "Informe médico para el trabajador"],
  preoperatorio: ["EP", "Evaluación preoperatoria"],
};
export const InformeTrabajador = ({ d, firmaConjunto }: HojaDeConsulta) => <Informe d={d} variante="trabajador" firmaConjunto={firmaConjunto} />;
export const Preoperatoria = ({ d, firmaConjunto }: HojaDeConsulta) => <Informe d={d} variante="preoperatorio" firmaConjunto={firmaConjunto} />;

// Goniometría y espirometría: el detalle de los valores, solo si se llenaron (son opcionales)
function DetalleMedicion({ titulo, medicion }: { titulo: string; medicion: unknown }) {
  const med = normalizarMedicion(medicion);
  const n = (x: number | null) => (x === null ? "—" : String(x).replace(".", ","));
  // La tabla puede pasar de hoja entre filas (repite su encabezado); el título queda pegado a ella
  const encabezado = <div className="mb-1.5 break-after-avoid flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.13em] text-doc-acento after:h-px after:flex-1 after:bg-doc-linea">{titulo}</div>;
  const th = "border-b border-doc-linea px-1.5 py-0.5 font-bold";
  if (med?.tipo === "goniometria" && med.filas.length) {
    const filas = ordenarFilas(med.filas);
    return (
      <div className="mb-2">
        {encabezado}
        <table className="w-full border-collapse text-[10.5px]">
          <thead><tr className="text-left text-[8.5px] uppercase tracking-[.1em] text-doc-tenue"><th className={th}>Movimiento</th><th className={th}>Lado</th><th className={`${th} text-right`}>Medido</th><th className={`${th} text-right`}>Normal</th><th className={th}>Valoración</th></tr></thead>
          <tbody>
            {filas.map((f) => {
              const mv = movimiento(f.clave);
              const e = estadoFila(f);
              return (
                <tr key={`${f.clave}${f.lado}`} className={e.estado !== "normal" ? "font-semibold" : undefined}>
                  <td className="px-1.5 py-0.5">{mv?.articulacion} · {mv?.nombre}</td>
                  <td className="px-1.5 py-0.5">{f.lado === "D" ? "Der." : f.lado === "I" ? "Izq." : "—"}</td>
                  <td className="px-1.5 py-0.5 text-right tabular-nums">{f.grados}°</td>
                  <td className="px-1.5 py-0.5 text-right tabular-nums">{f.normal}°</td>
                  <td className="px-1.5 py-0.5">{e.estado === "normal" ? "Conservado" : e.estado === "fuera" ? "Limitación leve" : "Limitación marcada"}{e.pct !== null ? ` (${e.pct} %)` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {med.nota?.trim() && <p className="mt-1 text-[10.5px]">{med.nota.trim()}</p>}
        <p className="mt-0.5 text-[9px] text-doc-tenue">Valores normales AAOS.</p>
      </div>
    );
  }
  if (med?.tipo === "espirometria") {
    const v = med.valores;
    const i = interpretarEspiro(v);
    if (!i.estado) return null;
    return (
      <div className="mb-2">
        {encabezado}
        <table className="w-full border-collapse text-[10.5px]">
          <thead><tr className="text-left text-[8.5px] uppercase tracking-[.1em] text-doc-tenue"><th className={th}>FVC</th><th className={th}>FEV1</th><th className={th}>FEV1/FVC</th><th className={th}>PEF</th></tr></thead>
          <tbody><tr className="tabular-nums">
            <td className="px-1.5 py-0.5">{n(v.fvc)} L{v.fvcPct !== null ? ` · ${n(v.fvcPct)} %` : ""}</td>
            <td className="px-1.5 py-0.5">{n(v.fev1)} L{v.fev1Pct !== null ? ` · ${n(v.fev1Pct)} %` : ""}</td>
            <td className="px-1.5 py-0.5">{n(v.relacion ?? relacionCalculada(v))} %</td>
            <td className="px-1.5 py-0.5">{v.pef === null ? "—" : `${n(v.pef)} L/s`}</td>
          </tr></tbody>
        </table>
        <p className="mt-1 text-[10.5px] font-semibold">{i.patron}{i.gravedad ? ` ${i.gravedad}` : ""}.{med.nota?.trim() ? ` ${med.nota.trim()}` : ""}</p>
        <p className="mt-0.5 text-[9px] text-doc-tenue">% = del valor previsto. Criterio ATS/ERS 2005.</p>
      </div>
    );
  }
  return null;
}

// Examen por sistema, compacto (Cesar, 09-nov-2026: la consulta salía en 3 hojas): lo alterado va primero, una fila
// por sistema con lo que escribió el médico; lo que quedó igual al «normal» del catálogo se agrupa en una línea por texto
// («NRS: General · Neurológico · …»), sin perder ningún sistema. Nada se resume en silencio: cada sistema sale nombrado.
const ABREVIATURAS: Record<string, string> = { NRS: "no refiere síntomas" };

function gruposExamen(filas: FilaExamen[]) {
  const llenas = filas.filter((x) => x.valor.trim());
  // Sin texto «normal» en el catálogo no hay con qué comparar: va como fila, sin marca
  const detalle = llenas.filter((x) => !x.normal.trim() || x.valor.trim() !== x.normal.trim());
  const normales = new Map<string, string[]>();
  for (const x of llenas) if (!detalle.includes(x)) normales.set(x.normal.trim(), [...(normales.get(x.normal.trim()) ?? []), x.nombre]);
  return { detalle, normales: [...normales] };
}

function ColumnaExamen({ titulo, filas }: { titulo: string; filas: FilaExamen[] }) {
  const { detalle, normales } = gruposExamen(filas);
  if (!detalle.length && !normales.length) return null;
  return (
    <div className="min-w-0">
      <div className="mb-0.5 break-after-avoid text-[10px] font-bold uppercase tracking-[.1em] text-[#203f42]">{titulo}</div>
      <div className="doc-examen-lista font-medium text-[#15262a]">
        {detalle.map((x) => {
          const alterado = x.normal.trim() !== "";
          return (
            <p key={x.clave} className="break-inside-avoid">
              <b className={alterado ? "font-bold" : "font-semibold"}>{x.nombre}:</b>{" "}
              <span className={alterado ? "font-semibold" : undefined}>{x.valor.trim()}</span>
              {alterado && <span className="ml-1 rounded-full border border-doc-linea px-1.5 text-[8.5px] font-normal text-[#34494c]">alterado</span>}
            </p>
          );
        })}
        {normales.map(([texto, nombres]) => nombres.length === 1 && !ABREVIATURAS[texto] ? (
          <p key={texto} className="break-inside-avoid"><b className="font-semibold">{nombres[0]}:</b> {texto}</p>
        ) : (
          <p key={texto} className="break-inside-avoid">
            <b className="font-semibold">{texto}</b>
            {ABREVIATURAS[texto] && <span className="text-[#253c40]"> ({ABREVIATURAS[texto]})</span>}: <span className="text-[#253c40]">{nombres.join(" · ")}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

// El informe da a cada examen todo el ancho para repartir sus propias entradas. La historia conserva sus columnas.
function ExamenCompacto({ funcional, fisico }: { funcional: FilaExamen[]; fisico: FilaExamen[] }) {
  const hayF = funcional.some((x) => x.valor.trim());
  const hayX = fisico.some((x) => x.valor.trim());
  if (!hayF && !hayX) return null;
  return (
    <div data-prueba="bloque" className="mb-2.5 border-t-[1.5px] border-doc-acento pt-1.5">
      <div className="mb-1 text-[10px] font-extrabold uppercase tracking-[.13em] text-doc-acento">Examen funcional y físico</div>
      <div className={`doc-examen grid gap-x-6 gap-y-1.5 text-[11px] leading-snug ${hayF && hayX ? "grid-cols-2" : "grid-cols-1"}`}>
        <ColumnaExamen titulo="Funcional" filas={funcional} />
        <ColumnaExamen titulo="Físico" filas={fisico} />
      </div>
    </div>
  );
}

// Desde la hoja 2, una línea arriba identifica la hoja suelta (Diseño, 09-nov-2026): nombre, cédula, documento, folio y
// «Hoja N de M». Va en el margen de la página (@page), así no quita alto al contenido. Sin páginas con nombre: en el
// Chromium 141 del CI, «page: consulta» hacía salir la consulta en 3 hojas. Por eso va en el @page general y solo
// cuando la impresión es UN documento (el lote lo apaga: mezclaría el nombre de otro trabajador en sus hojas).
// El texto entra en una cadena CSS: se quitan comillas, barras, < > y saltos para que nunca rompa la regla ni la etiqueta
export function IdentHojas({ texto }: { texto: string }) {
  const limpio = texto.replace(/["\\<>\r\n]/g, " ").replace(/\s+/g, " ").trim();
  // 7 pt y un solo renglón (Diseño, 12-nov): la identificación a la izquierda, ancha, y «Hoja N de M» aparte a la
  // derecha (igual que la relación de atendidos). Un nombre larguísimo baja a un 2.º renglón en vez de pisar «Hoja N de M»
  const letra = "font: 7pt ui-monospace, Consolas, monospace; color: #55625f;";
  const css = `@page { @top-left { content: "${limpio}"; ${letra} width: 80%; } @top-right { content: "Hoja " counter(page) " de " counter(pages); ${letra} white-space: nowrap; } }
@page :first { @top-left { content: ""; } @top-right { content: ""; } }`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export function Informe({ d, variante = "completo", identificar = true, material, firmaConjunto, proxima, historiaConsulta, consentimientoHistoria }: HojaDeConsulta & { historiaConsulta?: boolean; consentimientoHistoria?: string; material?: MaterialInforme | null; variante?: VarianteInforme; identificar?: boolean; proxima?: { tipo: string; fecha: string } | null }) {
  const laboral = variante === "completo";
  const recibo = historiaConsulta ? `Revisé la historia clínica de mi atención del ${fechaCorta(d.datos.fecha)}. Mi firma se limita a esta consulta y no autoriza su envío a terceros.` : `Confirmo que acudí a la evaluación del ${fechaCorta(d.datos.fecha)} y recibí este informe${firmaConjunto ? " y los documentos indicados" : ""}. La comunicación de resultados requiere mi autorización expresa y separada.`;
  const certificacion = !laboral || material?.actaAsistencia ? null : !d.impreso.historica || material || firmaConjunto ? recibo
    : esParticular(d.empresa) ? CERTIFICACION_PARTICULAR : d.org.ajustes.certificacion_trabajador ?? CERTIFICACION_TRABAJADOR;
  const [prefijo, titulo] = historiaConsulta ? ["HC", "Historia clínica de esta atención"] : TITULO_INFORME[variante];
  return (
    <Hoja className="doc-hoja-compacta print:block">
      {identificar && !firmaConjunto && <IdentHojas texto={[d.trabajador.nombre.toUpperCase(), d.trabajador.cedula, titulo, `Folio ${folio(prefijo, d.datos.id)}`].join(" · ")} />}
      <Membrete d={d} />
      <Titulo d={d} prefijo={prefijo} sub={[d.motivo?.nombre, d.datos.tipo].filter(Boolean).join(" · ")}>{titulo}</Titulo>
      <DatosPaciente d={d} completo={variante !== "trabajador"} omitirFichaVacia />
      <div className="[&_tr]:break-inside-avoid">
        <CuerpoConsulta nacimiento={d.extra?.fecha_nacimiento} c={d.datos} evaluacion={d.motivo} sin={d.sin} ajustes={d.org.ajustes} variante={variante} particular={esParticular(d.empresa)} compacto privado={laboral && (!!material || historiaConsulta)} />
      </div>
      {variante !== "preoperatorio" && proxima && <p data-proxima-evaluacion="" className="mt-1 break-inside-avoid border-l-[3px] border-doc-linea py-1 pl-2.5 text-[9pt] leading-tight">
        <b>Próxima evaluación</b> · {proxima.tipo} · {new Intl.DateTimeFormat("es-VE", { weekday: "long", timeZone: "UTC" }).format(new Date(proxima.fecha + "T12:00:00Z"))} {fechaCorta(proxima.fecha)}
      </p>}
      {laboral && material && <FotosConsulta key={d.datos.id + ":" + d.datos.revision} fotos={material.fotos} comparar={material.comparar} />}
      {/* Los consentimientos ya firmados se conservan íntegros, sin reutilizar su trazo. */}
      <div className="doc-cierre mt-auto break-inside-avoid">
        <Firmas compacto>
          {material?.actaAsistencia ? <div data-acredita-asistencia="" className="max-w-[78mm] text-[9pt] leading-snug">
            <b>Asistencia acreditada en anexo.</b> La firma del comprobante adjunto se limita a la asistencia.
            No acredita recepción de este informe ni autoriza compartirlo.
          </div> : laboral || firmaConjunto ? <FirmaTrabajador d={d} informe={laboral} recibido={!laboral} /> : <span />}
          <FirmaMedico d={d} compacto />
        </Firmas>
        {certificacion && <p className="mt-1 border-l-[3px] border-doc-linea py-0.5 pl-2.5 text-[8.5pt] leading-snug text-doc-tenue"><b className="text-[#15201e]">Certificación del {esParticular(d.empresa) ? "paciente" : "trabajador"}.</b> {certificacion}</p>}
        {laboral && firmaConjunto && !historiaConsulta && <div data-lista-documentos="" />}
        {historiaConsulta && (consentimientoHistoria ? <ConsentimientoConsulta url={consentimientoHistoria} /> : <div data-consentimiento-historia="" />)}
        {laboral && material?.consentimiento && <ConsentimientoConsulta url={material.consentimiento} />}
        {laboral && material && !material.consentimiento && !material.anteriores && !material.incompleto &&
          <div data-espacio-consentimiento="" />}
        {laboral && material && !material.incompleto && !esParticular(d.empresa) && d.empresa.razon_social?.trim() &&
          <div data-espacio-resultados={d.empresa.razon_social.trim()} />}
        <Pie d={d} compacto />
      </div>
    </Hoja>
  );
}

// Contenido clínico de una consulta, igual en el informe y en cada consulta de la historia clínica.
// antecedentes=false: la historia los omite cuando no cambiaron desde la consulta anterior.
export function CuerpoConsulta({ nacimiento, c, evaluacion, sin, ajustes, variante = "completo", antecedentes = true, particular = false, compacto = false, privado = false }: {
  nacimiento?: string | null; c: DatosConsulta; evaluacion?: { nombre?: string | null; codigo?: string | null } | null; sin: OpcionImpresion[]; ajustes: AjustesDocumentos; variante?: VarianteInforme; antecedentes?: boolean; particular?: boolean; compacto?: boolean; privado?: boolean;
}) {
  const laboral = variante === "completo";
  // Solo nombres del catálogo. La nota privada libre nunca pasa a la impresión.
  const procedimientos = privado && laboral ? leerProcedimientos(c.observacionPrivada ?? "").seleccion : [];
  const medicamentos = c.tratamiento.filter(m => m.medicina?.trim());
  const sv = c.signos;
  const valImc = imc(sv.peso, sv.talla);
  const alterados = alteradosDe(c);
  const ant = resumenAntecedentes(c.antecedentes);
  const habitos = resumenHabitos(c.habitos);
  const etiquetas = etiquetasAptitud(ajustes.palabra_aptitud, evaluacion);
  const clase = c.aptitud.clasificacion || null;
  const signos = [
    ["TA", sv.ta, "mmHg"], ["FC", sv.fc, "lpm"], ["FR", sv.fr, "rpm"], ["Temp.", sv.temp, "°C"], ["SatO₂", sv.sat, "%"],
    ["Peso · Talla", sv.peso || sv.talla ? `${sv.peso ?? "—"} kg · ${sv.talla ?? "—"} cm` : "", ""],
    ["IMC", valImc !== null ? String(valImc).replace(".", ",") : "", clasificarImc(valImc)?.texto.toLowerCase() ?? ""],
  ].filter(([, v]) => v) as [string, string, string][];
  const motivo = [c.motivoTexto, c.enfermedadActual].filter(Boolean).join("\n");
  const motivoConSignos = compacto && motivo.length > 0 && motivo.length <= 180 && signos.length > 0 && signos.length <= 3;
  const diagnosticoBreve = compacto && c.diagnosticos.length === 1 ? c.diagnosticos[0] : null;
  return (
    <>
      <div className={motivoConSignos ? "doc-motivo-signos" : "contents"}>
        {motivo && <Bloque titulo="Motivo y enfermedad actual">{motivo}</Bloque>}
        {signos.length > 0 && (
          <Bloque titulo="Signos vitales y antropometría">
            <div className="flex flex-wrap overflow-hidden rounded-lg border border-doc-linea">
              {signos.map(([k, v, u]) => (
                <div key={k} className="flex-1 border-r border-doc-linea px-2 py-0.5 text-center last:border-r-0">
                  <div className="text-[6.5pt] font-semibold uppercase leading-tight tracking-[.1em] text-doc-tenue">{k}</div>
                  <span className="whitespace-nowrap"><span className="font-cifra text-[13px] font-medium">{v}</span> <span className="text-[9px] text-doc-tenue">{u}</span></span>
                </div>
              ))}
            </div>
          </Bloque>
        )}
      </div>
      {antecedentes && (
        <Bloque titulo="Antecedentes">
        {/* Personales largos van a todo el ancho: en un tercio de hoja se volvían una columna alta y angosta */}
        <div className={`grid gap-x-5 gap-y-1 ${ant.personales.length > 70 ? "grid-cols-2" : "grid-cols-3"}`}>
          <div className={ant.personales.length > 70 ? "col-span-2" : undefined}><div className="text-[10.5px] text-doc-tenue">Personales</div><b className="font-semibold">{ant.personales}</b></div>
          <div><div className="text-[10.5px] text-doc-tenue">Familiares</div><b className="font-semibold">{ant.familiares}</b></div>
          {habitos && <div><div className="text-[10.5px] text-doc-tenue">Hábitos psicobiológicos</div><b className="font-semibold">{habitos}</b></div>}
        </div>
        </Bloque>
      )}
      {sin.includes("examen") ? (
        <Bloque titulo="Examen físico y funcional">
          {alterados.length ? <>Dentro de límites normales, excepto:{"\n"}{alterados.map((x) => `• ${x.nombre}: ${x.valor}`).join("\n")}</> : "Dentro de límites normales."}
        </Bloque>
      ) : (
        <ExamenCompacto funcional={c.examenFuncional} fisico={c.examenFisico} />
      )}
      {c.paraclinicos.length > 0 && (
        <Bloque titulo="Exámenes paraclínicos">
          <div className="grid grid-cols-2 gap-x-6">{c.paraclinicos.map((p) => <div key={p.nombre}><b className="font-semibold">{p.nombre}:</b> {textoResultado(p)}</div>)}</div>
        </Bloque>
      )}
      {c.paraclinicos.map((p) => <DetalleMedicion key={`m-${p.id}`} titulo={p.nombre} medicion={p.medicion} />)}
      <Bloque titulo="Diagnósticos">
        {c.sano && !c.diagnosticos.length ? (
          (edadEnConsulta(nacimiento, c.fecha) ?? -1) >= 18 ? "Adulto sano" : "Paciente sano"
        ) : diagnosticoBreve ? (
          <p>
            <b className="font-semibold">{diagnosticoBreve.descripcion}</b>
            <span className="ml-2 text-[10px] text-doc-tenue">
              {sinCodigo(diagnosticoBreve.cie10) ? "sin CIE-10" : `CIE-10 ${diagnosticoBreve.cie10}`} · {ETIQUETA_ORIGEN[diagnosticoBreve.origen]}
            </span>
            {privado && laboral && diagnosticoBreve.nota && <span className="block whitespace-pre-wrap break-words">Evolución · {diagnosticoBreve.nota}</span>}
          </p>
        ) : c.diagnosticos.length ? (
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="text-left text-[8.5px] uppercase tracking-[.1em] text-doc-tenue">
                <th className="w-20 border-b border-doc-linea px-1.5 py-1 font-bold">CIE-10</th><th className="border-b border-doc-linea px-1.5 py-1 font-bold">Diagnóstico</th><th className="border-b border-doc-linea px-1.5 py-1 font-bold">Origen</th>
              </tr>
            </thead>
            <tbody>
              {c.diagnosticos.map((x, i) => (
                <tr key={i} className="border-b border-[#edf1f0]">
                  <td className="px-1.5 py-0.5 font-cifra">{sinCodigo(x.cie10) ? "sin CIE-10" : x.cie10}</td><td className="px-1.5 py-0.5">{x.descripcion}
                    {privado && laboral && x.nota && <span className="block whitespace-pre-wrap break-words">Evolución · {x.nota}</span>}</td>
                  <td className="px-1.5 py-0.5"><span className="rounded-full border border-doc-linea px-2 text-[9.5px] text-doc-tenue">{ETIQUETA_ORIGEN[x.origen]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : "—"}
      </Bloque>
      {laboral && clase && (
        <Bloque titulo="Aptitud">
          <b className={COLOR_APTITUD[clase]}>{etiquetas[clase]}.</b>
          {c.aptitud.vigenteHasta && ` Vigente hasta el ${fechaCorta(c.aptitud.vigenteHasta)}.`}
          {c.aptitud.limitaciones.length > 0 && !sin.includes("limitaciones") && ` Restricciones: ${c.aptitud.limitaciones.join(", ")}.`}
        </Bloque>
      )}
      {/* Medicina general: la condición con la que sale el trabajador (no es elegibilidad para el cargo) */}
      {frasesCondicion(c.condicion).length > 0 && <Bloque titulo="Evaluación de condición">{frasesCondicion(c.condicion).join(" ")}</Bloque>}
      {procedimientos.length > 0 && <Bloque titulo="Procedimientos realizados en consulta">{procedimientos.join(" · ")}</Bloque>}
      {(medicamentos.length > 0 || (privado && c.indicaciones?.trim())) && (
        <Bloque titulo={medicamentos.length ? "Tratamiento" : "Indicaciones"}>
          {medicamentos.length > 0 && <Lista columnas={1} texto={medicamentos.map((m) => [nombreConConcentracion(m), m.presentacion, m.dosis, m.via, m.frecuencia, m.duracion, m.observacion].filter(Boolean).join(" · ")).join("\n")} />}
          {c.indicaciones && <p className="mt-1">{c.indicaciones}</p>}
        </Bloque>
      )}
      {c.reposo.activo && <Bloque titulo="Reposo">Del {fechaCorta(c.reposo.desde)} al {fechaCorta(c.reposo.hasta)}.</Bloque>}
      {c.interconsultas.length > 0 && <Bloque titulo="Referencias">{c.interconsultas.map((x) => `${x.especialidad}: ${x.motivo}`).join("\n")}</Bloque>}
      {c.conclusiones && !sin.includes("conclusiones") && <Bloque titulo={variante === "preoperatorio" ? "Riesgo quirúrgico y conclusión" : "Conclusiones"}><Lista texto={c.conclusiones} /></Bloque>}
      {(c.recomendacionesTrabajador || c.aptitud.observacion) && <Bloque titulo={particular ? "Recomendaciones al paciente" : "Recomendaciones al trabajador"}><Lista texto={c.recomendacionesTrabajador || c.aptitud.observacion} /></Bloque>}
      {laboral && sinRepetidas(c.recomendacionesEmpresa, c.recomendacionesTrabajador || c.aptitud.observacion).trim() && (
        <Bloque titulo={particular ? "Recomendaciones" : "Recomendaciones a la empresa"}><Lista texto={sinRepetidas(c.recomendacionesEmpresa, c.recomendacionesTrabajador || c.aptitud.observacion)} /></Bloque>
      )}
    </>
  );
}

// Lo que necesita una mitad del récipe: también la usa la indicación o récipe sin consulta (/imprimir/indicacion)
export type DatosHojaRecipe = Pick<DatosDocumento, "org" | "medicoDatos" | "sin"> & {
  datos: { fecha: string }; trabajador: { nombre: string; cedula: string }; extra: { fecha_nacimiento: string | null };
};

export function MitadRecipe({ d, titulo, children, vence: conVence = true, firmaConjunto }: { d: DatosHojaRecipe; titulo: string; children: React.ReactNode; vence?: boolean; firmaConjunto?: boolean }) {
  const m = d.medicoDatos;
  const vence = sumarDias(d.datos.fecha, 30);
  const img = imagenesMedico(d);
  return (
    <div className="flex flex-col rounded-lg border border-doc-linea p-4">
      <div className="mb-2 border-b border-doc-linea pb-2 text-[12px]">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {d.org.logo && <img src={d.org.logo} alt="" className="h-10 max-w-24 shrink-0 object-contain" />}
          <div className="min-w-0">
            <div className="text-[13px] font-extrabold uppercase text-doc-acento">{d.org.nombre}</div>
            <div className="text-doc-tenue">{d.org.direccion} · RIF {d.org.rif}</div>
          </div>
        </div>
        <div className="mt-1 font-semibold">{m?.nombre_completo} · C.I. {m?.cedula} · MPPS {m?.mpps}</div>
      </div>
      <div className="mb-2 text-center text-[11px] font-extrabold uppercase tracking-[.14em] text-doc-acento">{titulo}</div>
      <div className="mb-2 text-[12px]">
        <b>Paciente:</b> {d.trabajador.nombre} · <b>C.I.</b> {d.trabajador.cedula} · <b>Año de nac.:</b> {d.extra.fecha_nacimiento?.slice(0, 4)}
      </div>
      <div className="flex-1 whitespace-pre-line">{children}</div>
      <div className="mt-5 flex items-end justify-between text-[10.5px]">
        <div className="font-cifra text-doc-tenue">
          <div>Emisión {fechaCorta(d.datos.fecha)}</div>
          {conVence && <div>Vence {fechaCorta(vence)}</div>}
          {firmaConjunto && <RecibidoCompacto texto="Recibí récipe e indicaciones" />}
        </div>
        {d.org.ajustes.firma_sello_separados !== false ? (
          <div className="flex min-w-0 items-end gap-1.5">
            <div className="w-32 min-w-0 text-center">
              <div className="relative mb-1 h-20 border-b border-[#15201e]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img.firma && <img src={img.firma} alt="" className="absolute inset-x-0 bottom-0 mx-auto h-full w-full object-contain" />}
              </div>
              Firma
            </div>
            <CasillaSello className="h-[104px] w-[114px]" imagen={img.sello} />
          </div>
        ) : (
          <div className="min-w-0 text-center">
            <div className="mb-1 flex h-24 w-56 max-w-full items-end border-b border-[#15201e]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {img.firma && <img src={img.firma} alt="" className="h-full min-w-0 flex-1 object-contain" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {img.sello && <img src={img.sello} alt="" className="h-full min-w-0 flex-1 object-contain" />}
            </div>Firma y sello
          </div>
        )}
      </div>
    </div>
  );
}

export function Recipe({ d, firmaConjunto }: HojaDeConsulta) {
  const meds = d.datos.tratamiento.filter((x) => x.medicina?.trim());
  if (faltantesRecipe(d).length) return null;
  if (!meds.length) return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="IN">Indicaciones para el paciente</Titulo>
      <DatosPaciente d={d} completo={false} omitirFichaVacia />
      <div className="whitespace-pre-line [overflow-wrap:anywhere]">{d.datos.indicaciones}</div>
      <Firmas>{firmaConjunto ? <FirmaTrabajador d={d} recibido /> : <span />}<FirmaMedico d={d} /></Firmas>
      <Pie d={d} />
    </Hoja>
  );
  return (
    <Hoja horizontal>
      <div className="grid flex-1 grid-cols-2 gap-5">
        <MitadRecipe d={d} titulo="Récipe">
          {meds.map((x, i) => `${i + 1}. ${nombreConConcentracion(x)} · ${x.presentacion}${x.notaFarmacia ? `\n   Farmacia: ${x.notaFarmacia}` : ""}`).join("\n")}
        </MitadRecipe>
        <MitadRecipe d={d} titulo="Indicaciones" firmaConjunto={firmaConjunto}>
          {meds.map((x, i) => `${i + 1}. ${x.medicina}: ${x.dosis} vía ${x.via.toLowerCase()} ${x.frecuencia.toLowerCase()} por ${x.duracion.toLowerCase()}${x.observacion ? `. ${x.observacion}` : ""}`).join("\n")}
          {d.datos.indicaciones && `\n\n${d.datos.indicaciones}`}
        </MitadRecipe>
      </div>
      <Pie d={d} derecha={`Folio ${folio("RC", d.datos.id)}`} />
    </Hoja>
  );
}

// Pre-empleo: sale como «Autorización de exámenes pre-empleo», con la nota del VIH y la autorización firmada por el aspirante
const esPreempleo = (d: DatosDocumento) => /pre.?empleo|ingreso/i.test(d.motivo?.nombre ?? "");

// Cada examen de la orden está pedido: sale con su casilla marcada (Cesar, 06-nov: la casilla vacía parecía que faltaba
// marcarla para que la orden valiera)
function Pedido() {
  // SVG y no el carácter ✓: con fuentes que no lo traen, el texto se imprimía como un cuadro vacío
  return <span aria-hidden className="grid size-3 shrink-0 place-items-center rounded-[2px] border border-[#15201e] text-[#15201e]"><Check className="size-2.5" strokeWidth={3} /></span>;
}

// parte: orden de una sola clase de estudio («rayos X», «laboratorio»…), como las del enlace de registro
export function Orden({ d, parte, firmaConjunto }: HojaDeConsulta & { parte?: string }) {
  const a = d.org.ajustes;
  const pre = esPreempleo(d);
  const notaPre = pre ? a.orden_nota_preempleo ?? NOTA_PREEMPLEO_VIH : null;
  const certificacion = pre && !firmaConjunto ? (esParticular(d.empresa) ? CERTIFICACION_PARTICULAR : a.certificacion_trabajador ?? CERTIFICACION_TRABAJADOR) : null;
  const examenes = d.datos.paraclinicos;
  const grupos = new Map<string, string[]>();
  for (const p of examenes) grupos.set(p.grupo ?? "Otros", [...(grupos.get(p.grupo ?? "Otros") ?? []), p.nombre]);
  return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="OE" sub={[d.motivo?.nombre, pre && parte && `Orden de ${parte}`].filter(Boolean).join(" · ") || null}>
        {pre && !firmaConjunto ? "Autorización de exámenes pre-empleo" : parte ? `Orden de ${parte}` : "Orden de exámenes paraclínicos"}
      </Titulo>
      <DatosPaciente d={d} completo={false} />
      {examenes.length === 0 ? (
        <p>Esta consulta no tiene exámenes solicitados.</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
          {[...grupos].map(([grupo, nombres]) => (
            <div key={grupo} className="break-inside-avoid">
              <div className="mb-1.5 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.13em] text-doc-acento after:h-px after:flex-1 after:bg-doc-linea">{grupo}</div>
              {nombres.map((n) => <div key={n} className="flex items-center gap-2 py-0.5"><Pedido />{n}</div>)}
            </div>
          ))}
        </div>
      )}
      {[notaPre, a.orden_nota].filter(Boolean).map((n) => <p key={n} className="mt-4 border-l-[3px] border-doc-linea py-1 pl-2.5 text-[11px] text-doc-tenue">{n}</p>)}
      {certificacion && <p className="mt-3 border-l-[3px] border-doc-linea py-1 pl-2.5 text-[10px] text-doc-tenue"><b className="text-[#15201e]">Autorización del aspirante.</b> {certificacion}</p>}
      <Firmas>
        {firmaConjunto || certificacion ? <FirmaTrabajador d={d} recibido={firmaConjunto} /> : <span />}
        <FirmaMedico d={d} etiqueta="Médico solicitante" />
      </Firmas>
      <Pie d={d} />
    </Hoja>
  );
}

export function Certificado({ d, firmaConjunto }: HojaDeConsulta) {
  const c = d.datos;
  const a = d.org.ajustes;
  const alterados = alteradosDe(d.datos);
  const clase = c.aptitud.clasificacion || null;
  return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="CS" sub={d.motivo?.nombre ?? null}>{a.certificado_titulo ?? "Certificado de salud"}</Titulo>
      <p className="my-3 text-[13px] leading-relaxed">
        Quien suscribe, médico del servicio de salud ocupacional, certifica que evaluó a <b>{d.trabajador.nombre}</b>, C.I. <b>{d.trabajador.cedula}</b>,
        {d.trabajador.cargo && !esParticular(d.empresa) && <> {d.trabajador.cargo.toLowerCase()} de <b>{d.empresa.razon_social}</b>,</>} el día {fechaLarga(c.fecha)}
        {d.motivo?.nombre ? `, con motivo de evaluación ${d.motivo.nombre.toLowerCase()}` : ""}, encontrando:
      </p>
      <Bloque titulo="Examen funcional y físico">
        {alterados.length ? alterados.map((x) => `• ${x.nombre}: ${x.valor}`).join("\n") : "Dentro de límites normales."}
      </Bloque>
      {/* Espirometría y goniometría no salen en el certificado (puede ir a la empresa): solo en el informe médico */}
      {c.paraclinicos.some((p) => !p.medicion) && (
        <Bloque titulo="Exámenes paraclínicos">{c.paraclinicos.filter((p) => !p.medicion).map((p) => `• ${p.nombre}: ${textoResultado(p)}`).join("\n")}</Bloque>
      )}
      <Bloque titulo="Conclusión">
        {c.sano ? "Trabajador sano de acuerdo con los protocolos de evaluación clínica ocupacional." : c.conclusiones || "Ver informe médico."}
      </Bloque>
      {clase && <div className="mb-3"><Veredicto tono={TONO_APTITUD[clase]} texto={etiquetasAptitud(a.palabra_aptitud, d.motivo)[clase]} /></div>}
      {!clase && frasesCondicion(c.condicion).length > 0 && <Bloque titulo="Evaluación de condición">{frasesCondicion(c.condicion).join(" ")}</Bloque>}
      {(a.certificado_nota ?? NOTA_CERTIFICADO_SACS) && <p className="mt-2 text-[11.5px]">{a.certificado_nota ?? NOTA_CERTIFICADO_SACS}</p>}
      <p className="mt-2 text-[11.5px] text-doc-tenue">Certificado que se expide a solicitud de la parte interesada.</p>
      <Firmas>
        {firmaConjunto ? <FirmaTrabajador d={d} recibido /> : <span />}
        <FirmaMedico d={d} />
      </Firmas>
      <Pie d={d} />
    </Hoja>
  );
}

// Referencia a especialista: una carta por cada interconsulta indicada en la consulta
export function Referencia({ d, seleccion, firmaConjunto }: HojaDeConsulta & { seleccion?: Set<number> }) {
  const c = d.datos;
  const refs = c.interconsultas.flatMap((r, indice) => r.especialidad?.trim() ? [{ r, indice }] : [])
    .map((v, i) => ({ ...v, folio: i + 1 }))
    .filter((v) => !seleccion || seleccion.has(v.indice));
  if (!refs.length) return <Hoja media><p>Esta consulta no tiene referencias indicadas.</p></Hoja>;
  const sv = c.signos;
  return (
    <>
      {refs.map(({ r, folio }) => (
        <Hoja key={folio}>
          <Membrete d={d} />
          <Titulo d={d} prefijo={`RF${folio}`} sub={r.especialidad}>Referencia médica</Titulo>
          <DatosPaciente d={d} completo={false} />
          {/* El saludo nombra al especialista del registro cuando se eligió (Cesar, 19-nov): «Especialista en …» */}
          {r.especialista?.nombre ? (
            <>
              <p className="mb-1 text-[13px]">Estimado(a) colega Dr(a). <b>{r.especialista.nombre}</b>, Especialista en <b>{r.especialidad}</b>:</p>
              {r.especialista.direccion && <p className="mb-3 text-[12px] text-doc-tenue">Consultorio: {r.especialista.direccion}</p>}
            </>
          ) : (
            <p className="mb-3 text-[13px]">Estimado(a) colega, Especialista en <b>{r.especialidad}</b>:</p>
          )}
          <p className="mb-4 text-[13px] leading-relaxed">
            Remito a <b>{d.trabajador.nombre}</b>, C.I. {d.trabajador.cedula}{d.trabajador.edad !== null && `, de ${d.trabajador.edad} años`}{esParticular(d.empresa) ? "" : `, trabajador(a) de ${d.empresa.razon_social}`}, para su evaluación y conducta.
          </p>
          <Bloque titulo="Motivo de la referencia">{r.motivo || "—"}</Bloque>
          {(c.motivoTexto || c.enfermedadActual) && <Bloque titulo="Resumen clínico">{[c.motivoTexto, c.enfermedadActual].filter(Boolean).join("\n")}</Bloque>}
          {Object.values(sv).some(Boolean) && (
            <Bloque titulo="Signos vitales">
              {[sv.ta && `TA ${sv.ta} mmHg`, sv.fc && `FC ${sv.fc} lpm`, sv.fr && `FR ${sv.fr} rpm`, sv.temp && `T ${sv.temp} °C`, sv.sat && `SatO₂ ${sv.sat} %`].filter(Boolean).join(" · ")}
            </Bloque>
          )}
          <Bloque titulo="Impresión diagnóstica">
            {c.diagnosticos.length ? c.diagnosticos.map((x) => textoDiagnostico(x.cie10, x.descripcion)).join("\n") : "—"}
          </Bloque>
          {c.tratamiento.some((m) => m.medicina) && (
            <Bloque titulo="Tratamiento indicado">{c.tratamiento.filter((m) => m.medicina).map((m) => [nombreConConcentracion(m), m.dosis, m.frecuencia].filter(Boolean).join(" · ")).join("\n")}</Bloque>
          )}
          <p className="mt-2 text-[12px]">Agradezco su atención y la contrarreferencia con sus hallazgos y recomendaciones.</p>
          <Firmas>
            {firmaConjunto ? <FirmaTrabajador d={d} recibido /> : <span />}
            <FirmaMedico d={d} etiqueta="Médico que refiere" />
          </Firmas>
          <Pie d={d} />
        </Hoja>
      ))}
    </>
  );
}

// Reubicación laboral: carta a la empresa con el puesto propuesto, el tiempo y las restricciones
export function Reubicacion({ d, firmaConjunto }: HojaDeConsulta) {
  const r = d.datos.reubicacion;
  if (!r.activa) return <Hoja media><p>Esta consulta no tiene reubicación indicada.</p></Hoja>;
  return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="RB" sub={r.tipo === "definitiva" ? "Definitiva" : "Temporal"}>Recomendación de reubicación laboral</Titulo>
      <DatosPaciente d={d} />
      <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
        <div className="rounded-lg border border-doc-linea px-3 py-2">
          <div className="text-[8.5px] font-bold uppercase tracking-[.1em] text-doc-tenue">Puesto actual</div>
          <div className="text-[14px] font-bold">{r.puestoActual || d.trabajador.cargo || "—"}</div>
        </div>
        <div className="grid place-items-center text-xl text-doc-acento">→</div>
        <div className="rounded-lg border-2 border-doc-acento bg-doc-suave px-3 py-2">
          <div className="text-[8.5px] font-bold uppercase tracking-[.1em] text-doc-tenue">Puesto o tareas propuestas</div>
          <div className="text-[14px] font-bold">{r.puestoPropuesto || "—"}</div>
        </div>
      </div>
      <Ficha
        celdas={[
          { k: "Tipo", v: r.tipo === "definitiva" ? "Definitiva" : "Temporal" },
          { k: "Desde", v: fechaCorta(r.desde) },
          { k: "Hasta", v: r.tipo === "temporal" ? fechaCorta(r.hasta) : "Indefinido" },
          { k: "Revisión", v: r.tipo === "temporal" && r.hasta ? `Control al ${fechaCorta(r.hasta)}` : "Según evolución" },
        ]}
      />
      {r.motivo && <Bloque titulo="Motivo médico">{r.motivo}</Bloque>}
      {r.restricciones && <Bloque titulo="Restricciones"><Lista texto={r.restricciones} /></Bloque>}
      {!esParticular(d.empresa) && <p className="mt-2 text-[12px]">
        Se recomienda a {d.empresa.razon_social} adecuar las tareas del trabajador según lo indicado, conforme a la LOPCYMAT, y notificar al servicio médico cualquier cambio en sus condiciones de trabajo.
      </p>}
      <Firmas>
        <FirmaTrabajador d={d} recibido={firmaConjunto} />
        <FirmaMedico d={d} etiqueta="Médico ocupacional" />
      </Firmas>
      <Pie d={d} />
    </Hoja>
  );
}

export function RecomendacionesLaborales({ d, firmaConjunto }: HojaDeConsulta) {
  const { recomendaciones, limitaciones, medidas, tieneContenido } = recomendacionesLaborales(d.datos);
  if (!tieneContenido) return <Hoja media><p>Esta consulta no tiene recomendaciones ni limitaciones laborales registradas.</p></Hoja>;
  return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="RL">Recomendaciones y limitaciones laborales</Titulo>
      <DatosPaciente d={d} completo={false} />
      {recomendaciones.length > 0 && <Bloque titulo="Recomendaciones para el trabajo"><Lista texto={recomendaciones.join("\n")} /></Bloque>}
      {limitaciones.length > 0 && <Bloque titulo="Limitaciones ocupacionales"><Lista texto={limitaciones.join("\n")} /></Bloque>}
      {medidas && <Bloque titulo="Medidas ocupacionales indicadas"><Lista texto={medidas} /></Bloque>}
      <Firmas>{firmaConjunto ? <FirmaTrabajador d={d} recibido /> : <span />}<FirmaMedico d={d} etiqueta="Médico ocupacional" /></Firmas>
      <Pie d={d} />
    </Hoja>
  );
}

// Informe médico de texto libre (cartas e informes que no encajan en otro documento)
export function InformeLibre({ d, firmaConjunto }: HojaDeConsulta) {
  const x = d.datos.informeLibre;
  if (!x.cuerpo.trim()) return <Hoja media><p>Esta consulta no tiene informe libre.</p></Hoja>;
  return (
    <Hoja>
      <Membrete d={d} />
      <Titulo d={d} prefijo="IL" sub={d.motivo?.nombre ?? null}>{x.titulo || "Informe médico"}</Titulo>
      <DatosPaciente d={d} completo={false} />
      {x.dirigidoA && <p className="mb-3 text-[13px]"><b>{x.dirigidoA}</b></p>}
      <div className="whitespace-pre-line text-[13px] leading-relaxed">{x.cuerpo}</div>
      <Firmas>
        {firmaConjunto ? <FirmaTrabajador d={d} recibido /> : <span />}
        <FirmaMedico d={d} />
      </Firmas>
      <Pie d={d} />
    </Hoja>
  );
}

// Constancia de atención médica (asistencia): deja constancia de que el trabajador acudió al servicio, a qué hora
// llegó y salió y, si lo hubo, el reposo. Por confidencialidad no lleva diagnóstico salvo que se pida (?dx=1).
// Media carta, como la plantilla «Constancia de atención médica» del SAME.
export function ConstanciaAtencion({ d, diagnostico = false, firmaConjunto, firmaIndividual }: HojaDeConsulta & { diagnostico?: boolean; firmaIndividual?: boolean }) {
  const c = d.datos;
  const t = d.trabajador;
  const llegada = hora12(d.hora);
  const salida = hora12(d.cierre);
  const minutos = d.cierre ? Math.round((Date.parse(d.cierre) - Date.parse(d.hora)) / 6e4) : null;
  const duracion = minutos !== null && minutos > 0 && minutos < 12 * 60 ? (minutos >= 60 ? `${Math.floor(minutos / 60)} h ${minutos % 60} min` : `${minutos} min`) : null;
  const r = c.reposo;
  const dias = r.activo && r.desde && r.hasta ? Math.round((Date.parse(r.hasta) - Date.parse(r.desde)) / 864e5) + 1 : null;
  const reintegro = r.activo && r.hasta ? sumarDias(r.hasta, 1) : null;
  const linea = <span className="inline-block w-24 border-b border-[#15201e] align-baseline" />;
  return (
    <Hoja media>
      <Membrete d={d} compacto />
      <Titulo d={d} prefijo="AT" compacto sub={firmaConjunto ? "Original de asistencia" : d.motivo?.nombre ?? null}>Constancia de atención médica</Titulo>
      <p className="mb-2 text-[12.5px] font-bold">A quien pueda interesar:</p>
      <p className="mb-3 text-[12.5px] leading-relaxed">
        Quien suscribe, médico del servicio de salud ocupacional, hace constar que <b>{t.nombre}</b>, C.I. <b>{t.cedula}</b>
        {t.cargo && !esParticular(d.empresa) ? <>, {t.cargo.toLowerCase()}</> : null}{esParticular(d.empresa) ? null : <> de <b>{d.empresa.razon_social}</b></>}, acudió a este servicio médico el día {fechaLarga(c.fecha)}, de {llegada ?? linea} a {salida ?? linea}
        {!firmaConjunto && d.motivo?.nombre ? `, con motivo de ${d.motivo.nombre.toLowerCase()}.` : salida ? "" : "."}
      </p>
      <div className="mb-3 grid grid-cols-4 gap-2.5">
        {[["Fecha", fechaCorta(c.fecha)], ["Llegada", llegada ?? ""], ["Salida", salida ?? ""], ["Tiempo", duracion ?? ""]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-doc-linea px-3 py-1.5">
            <div className="text-[8.5px] font-bold uppercase tracking-[.1em] text-doc-tenue">{k}</div>
            <div className="h-6 font-cifra text-[15px] font-medium">{v}</div>
          </div>
        ))}
      </div>
      {!firmaConjunto && diagnostico && c.diagnosticos.length > 0 && <p className="mb-1.5"><b>Diagnóstico:</b> {c.diagnosticos.map((x) => textoDiagnostico(x.cie10, x.descripcion)).join("; ")}</p>}
      {!firmaConjunto && dias !== null && (
        <p className="mb-1.5">
          Se indicó <b>reposo médico por {dias} día{dias === 1 ? "" : "s"}</b>, del {fechaCorta(r.desde)} al {fechaCorta(r.hasta)}, con reintegro el {fechaCorta(reintegro)}.
        </p>
      )}
      <p className="text-[11px] text-doc-tenue">Constancia que se expide a petición de la parte interesada.</p>
      <Firmas>
        {firmaConjunto || firmaIndividual ? <FirmaTrabajador d={d} recibido /> : <span />}
        <FirmaMedico d={d} compacto />
      </Firmas>
      <Pie d={d} derecha={`Folio ${folio("AT", c.id)}`} />
    </Hoja>
  );
}

// Tabla del SAME para la orden de atención: título sombreado y bordes
function TablaOrden({ titulo, filas }: { titulo: string; filas: [string, React.ReactNode][] }) {
  return (
    <table className="mb-2 w-full border-collapse break-inside-avoid text-[11px]">
      <thead><tr><th colSpan={4} className="border border-doc-linea bg-doc-suave px-2.5 py-0.5 text-left text-[10px] font-extrabold uppercase tracking-[.12em] text-doc-acento">{titulo}</th></tr></thead>
      <tbody>
        {Array.from({ length: Math.ceil(filas.length / 2) }, (_, i) => filas.slice(i * 2, i * 2 + 2)).map((par, i) => (
          <tr key={i}>
            {par.map(([k, v]) => (
              <Fragment key={k}>
                <td className="w-[17%] border border-doc-linea bg-[#f7faf9] px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[.06em] text-doc-tenue">{k}</td>
                <td className="border border-doc-linea px-2.5 py-0.5 font-semibold">{v || "—"}</td>
              </Fragment>
            ))}
            {par.length === 1 && <td colSpan={2} className="border border-doc-linea" />}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Orden de atención médica ocupacional (OAM del SAME): datos de la empresa y del trabajador, evaluación solicitada,
// riesgos del puesto y evaluaciones a practicar, con la certificación y la firma del trabajador.
export function OrdenAtencion({ d, firmaConjunto }: HojaDeConsulta) {
  const c = d.datos;
  const t = d.trabajador;
  const a = d.org.ajustes;
  const certificacion = firmaConjunto ? null : esParticular(d.empresa) ? CERTIFICACION_PARTICULAR : a.certificacion_trabajador ?? CERTIFICACION_TRABAJADOR;
  const evaluaciones = ["Historia clínica ocupacional", "Examen funcional", "Examen físico", ...c.paraclinicos.map((p) => p.nombre)];
  return (
    <Hoja>
      <Membrete d={d} compacto />
      <Titulo d={d} prefijo="OA" sub={d.motivo?.nombre ?? null}>Orden de atención médica ocupacional</Titulo>
      {esParticular(d.empresa) ? (
        <TablaOrden titulo="Atención" filas={[["Tipo", "Paciente particular (sin empresa)"], ["Ocupación", t.cargo]]} />
      ) : (
        <TablaOrden
          titulo="Empresa"
          filas={[["Razón social", d.empresa.razon_social], ["RIF", d.empresa.rif], ["Dependencia", d.dependencia], ["Cargo", t.cargo]]}
        />
      )}
      <TablaOrden
        titulo={esParticular(d.empresa) ? "Paciente" : "Trabajador"}
        filas={[
          ["Nombre", t.nombre], ["Cédula", t.cedula],
          ["Nacimiento", d.extra.fecha_nacimiento ? `${fechaCorta(d.extra.fecha_nacimiento)}${t.edad !== null ? ` (${t.edad} años)` : ""}` : null], ["Sexo", t.sexo === "F" ? "Femenino" : t.sexo === "M" ? "Masculino" : null],
          // Un particular no tiene ingreso, turno, ficha ni tipo de trabajador (Diseño, 05-nov)
          ...(esParticular(d.empresa) ? [] : [
            ["Ingreso", d.extra.fecha_ingreso ? fechaCorta(d.extra.fecha_ingreso) : null], ["Turno", d.extra.turno],
            ["Tipo", d.extra.tipo?.nombre], ["Ficha", d.extra.ficha],
          ] as [string, React.ReactNode][]),
        ]}
      />
      <TablaOrden
        titulo="Evaluación solicitada"
        filas={[["Motivo", d.motivo?.nombre], ["Tipo de consulta", c.tipo === "primera" ? "Primera vez" : c.tipo === "sucesiva" ? "Sucesiva" : "Derivada"], ["Fecha", fechaCorta(c.fecha)], ["Hora", hora12(d.hora)]]}
      />
      {!d.sin.includes("riesgos") && <BloqueRiesgos riesgos={t.riesgos} ajustes={a} />}
      <Bloque titulo="Evaluaciones a practicar">
        {/* Muchas evaluaciones (pre-empleo completo): tres columnas para que la orden quepa en una hoja */}
        <div className={`grid gap-x-8 ${evaluaciones.length > 12 ? "grid-cols-3 text-[11px]" : "grid-cols-2"}`}>
          {evaluaciones.map((n) => <div key={n} className="flex items-center gap-2 py-0.5"><Pedido />{n}</div>)}
        </div>
      </Bloque>
      {certificacion && <p className="mt-1 border-l-[3px] border-doc-linea py-1 pl-2.5 text-[10px] text-doc-tenue"><b className="text-[#15201e]">Certificación del {esParticular(d.empresa) ? "paciente" : "trabajador"}.</b> {certificacion}</p>}
      <Firmas compacto>
        <div className="flex items-end gap-3">
          <FirmaTrabajador d={d} recibido={firmaConjunto} />
          {!firmaConjunto && <div className="grid h-[70px] w-[56px] place-items-end justify-center rounded-lg border border-dashed border-[#9aa7a4] pb-1 text-[9px] text-[#9aa7a4]">Huella</div>}
        </div>
        <FirmaMedico d={d} etiqueta="Médico ocupacional" compacto />
      </Firmas>
      <Pie d={d} compacto />
    </Hoja>
  );
}

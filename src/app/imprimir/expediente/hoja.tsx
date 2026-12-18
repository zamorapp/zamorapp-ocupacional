import type { DatosDocumento } from "@/lib/documentos";
import { RecepcionOpcional, ValorRevisado } from "./panel";
import { corta, permiteConfirmarSano, relatoConsulta, TITULOS_HISTORIA, type AlcancePeriodo, type Sintesis } from "@/lib/historia-clinica";
import { DatosPaciente, FirmaMedico, FirmaTrabajador, Firmas, Hoja, Membrete, Pie, Titulo } from "../componentes";

function Detalle({ a, n }: { a: Sintesis; n: number }) {
  const lineas = [
    ["Motivo y evolución", a.detalle],
    ["Examen funcional", a.funcional],
    ["Examen físico", a.fisico],
    ["Signos y mediciones", a.signos],
    ["Diagnósticos", a.diagnosticos.join(" / ")],
    ["Tratamiento", a.tratamiento ? [a.farmacos, a.indicaciones].filter(Boolean).join(" · ") : "No consta tratamiento indicado"],
    ["Procedimientos", a.procedimientos.join(" · ") || "No constan procedimientos"],
    ["Reposo médico", a.reposos.join(" · ") || "No consta reposo médico"],
    ["Paraclínicos", a.estudios.join(" / ")],
    ["Conclusiones", a.conclusiones],
  ].filter(([,v]) => !!v);
  const cortaAtencion = lineas.reduce((s, [,v]) => s + v.length, 0) < 850;
  return <section data-atencion={n} className={"my-2.5 " + (cortaAtencion ? "break-inside-avoid" : "")}>
    <header className="flex break-after-avoid items-baseline gap-2 rounded bg-doc-suave px-2 py-1 font-semibold text-doc-acento">
      <span className="font-cifra text-[10px]">{String(n).padStart(2, "0")}</span>
      <h2 className="flex-1 text-[12px]">{corta(a.fecha)} · {a.motivo}</h2>
      {a.resultado && <span className="text-[10px]">Aptitud · {a.resultado}</span>}
    </header>
    <dl className="mt-1">
      {lineas.map(([k,v]) => <div key={k} className="grid grid-cols-[34mm_1fr] items-baseline gap-x-2 border-b border-doc-linea/60 py-0.5 print:py-[0.75px]">
        <dt className="text-[10.5px] font-semibold text-doc-tenue">{k}</dt>
        <dd className={k === "Diagnósticos" ? "font-bold" : ""}>{k === "Diagnósticos" && permiteConfirmarSano(a) ? <ValorRevisado posicion={n} previo={v} resultado="Adulto sano" /> : v}</dd>
      </div>)}
    </dl>
  </section>;
}

export function HojaPeriodo({ d, periodo, atenciones }: {
  d: DatosDocumento; periodo: AlcancePeriodo; atenciones: Sintesis[];
}) {
  const historia = periodo.modo === "historia";
  return <Hoja ajustar={false} className="doc-periodo [overflow-wrap:anywhere] print:block">
    <Membrete d={d} compacto />
    <Titulo d={d} compacto prefijo={historia ? "HCL" : "IMG"} sub={"Del " + corta(periodo.desde) + " al " + corta(periodo.hasta)}>
      {TITULOS_HISTORIA[periodo.modo]}
    </Titulo>
    <DatosPaciente d={d} completo={false} />
    <div className="mb-2 mt-1.5 flex flex-wrap justify-between gap-x-4 text-[10.5px] text-doc-tenue">
      <b>{periodo.seleccion && "Selección de consultas · "}Historia {d.extra.numero_historia} · {periodo.total} {periodo.total === 1 ? "atención" : "atenciones"}</b>
      <span>{periodo.anexos === 1 ? "1 archivo anexo" : periodo.anexos + " archivos anexos"} · Uso clínico confidencial</span>
    </div>
    {historia ? <div className="text-[11.5px] leading-snug print:leading-[1.3]">
      {atenciones.map((a,i) => <Detalle key={a.id} a={a} n={i+1} />)}
    </div> : <div className="space-y-2 text-[12.5px] leading-relaxed">
      {atenciones.map((a,i) => <p key={a.id} data-atencion={i+1} className="[orphans:3] [widows:3]">
        {permiteConfirmarSano(a) ? <ValorRevisado posicion={i + 1} previo={relatoConsulta(a)}
          resultado={relatoConsulta({ ...a, diagnosticos: ["Adulto sano"] })} /> : relatoConsulta(a)}
      </p>)}
    </div>}
    <div className="mt-2 break-before-avoid break-inside-avoid">
      <div className="flex flex-wrap justify-between gap-1 border-t border-doc-linea pt-1 text-[10px] text-doc-tenue">
        <span>Emite el documento el profesional que firma al pie.</span><b>{d.trabajador.nombre} · C.I. {d.trabajador.cedula}</b>
      </div>
      <Firmas compacto>
        <FirmaMedico d={d} etiqueta="Médico emisor" compacto />
        <RecepcionOpcional><FirmaTrabajador d={d} recibido /></RecepcionOpcional>
      </Firmas>
      <RecepcionOpcional><p className="mt-2 text-[10px] leading-snug text-doc-tenue">
        <b>Constancia de recepción.</b> Con mi firma confirmo que revisé y recibí este documento
        del {corta(periodo.desde)} al {corta(periodo.hasta)}{periodo.anexos > 0 ? " con los anexos indicados" : ""}.
        La firma no autoriza compartir resultados con terceros.
      </p></RecepcionOpcional>
      <Pie d={d} compacto derecha="Confidencial · Servicio médico" />
    </div>
  </Hoja>;
}

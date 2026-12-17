import { documentoDePrueba } from "@/lib/documentos-prueba";
import { TablaConsultasClinicas } from "@/components/app/tabla-consultas-clinicas";
import { examenDeDocumento } from "@/lib/consentimiento-informe";
import { permiteConfirmarSano, sintesis, TITULOS_HISTORIA, type ConsultaPeriodo } from "@/lib/historia-clinica";
import { guardarProcedimientos } from "@/lib/procedimientos-consulta";
import { HojaPeriodo } from "../../expediente/hoja";
import { PanelPeriodo } from "../../expediente/panel";
import { VisorFirmado } from "../../firmado/visor-firmado";
import { Reimpresion } from "@/components/firma/reimpresion";

// Exclusivo del banco de impresión. Todos los datos y anexos son sintéticos.
export async function EnsayoPeriodo({ caso, tema }: { caso?: string; tema?: string }) {
  const d = documentoDePrueba("normal");
  const uuid = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
  const numero = caso === "largo" || caso === "tabla" || caso === "relato" ? 11 : 1;
  const datos = d.datos;
  const filas = Array.from({length:numero}, (_,i) => {
    const registro: ConsultaPeriodo = {
      id:uuid(100+i),org_id:uuid(50),trabajador_id:d.trabajador.id,empresa_id:uuid(51),medico_id:null,
      revision:1,fecha:"2026-11-" + String(i+1).padStart(2,"0"),hora_inicio:"09:30:00",estado:"firmada",tipo:i ? "sucesiva":"primera",
      motivo:{nombre:["Revaloración ocupacional","Consulta médica general","Post vacacional","Periódico"][i%4]},
      sano:i%4===2,diagnosticos:i%4<2 ? datos.diagnosticos.slice(0,i%4+1) : [],
      tratamiento:i%4===0 ? datos.tratamiento.slice(0,1) : [],indicaciones:i%4===0 ? "Indicación de prueba." : "",
      reposos:i%4===0 ? [{desde:"2026-11-01",hasta:"2026-11-07"}] : [],
      examen_fisico:datos.examenFisico.slice(0,2),examen_funcional:datos.examenFuncional.slice(0,2),
      signos_vitales:datos.signos,observacion_privada:i%4===0 ? guardarProcedimientos("Interno",["Cura","Vendaje"]) : "",
      aptitudes:i%4===2 ? {clasificacion:"elegible"} : null, firma_origen:null, conclusiones:"Se programó control de prueba.",
      paraclinicos:i%4===0 ? datos.paraclinicos.slice(0,1) : [],
    };
    return sintesis(registro,d.extra.fecha_nacimiento);
  });
  const copia = {id:uuid(98),tipo:"informe" as const,revision:1,anterior:true,alcance:"Informe médico · Constancia de atención médica",
    creada:"2026-11-01T14:00:00Z",fotos:2};
  if (caso === "tabla") return <main data-ensayo-tabla="" className={(tema === "oscuro" ? "dark tema-oscuro " : "tema-claro ") + "min-h-dvh bg-background p-3 text-foreground sm:p-8"}>
    <TablaConsultasClinicas trabajador={d.trabajador.id} programar="Persona de prueba"
      filas={filas.map((f,i) => ({...f,permiteFirma:true,original:i===0?copia:undefined}))} />
    <Reimpresion copias={[copia]} consulta={filas[0].id} revision={2} enEditor />
  </main>;
  const material = caso === "original" || caso === "incompleto" || caso === "anexos";
  const imagen = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAACAAAAAUCAIAAABj86gYAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAK0lEQVQ4jWMQbamiKWIYtaBlNIiqRlOR6GhGqxotKkRHS9OW0QpHFG8YAACeqK+f8SQ6YgAAAABJRU5ErkJggg==","base64");
  const foto = "data:image/png;base64," + imagen.toString("base64");
  const pdf = async () => {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create({updateMetadata:false});
    doc.addPage([612,792]).drawText("Prueba de archivo privado", { x:70,y:620 });
    doc.addPage([612,792]).drawText("Fin del archivo de prueba", { x:70,y:620 });
    return Buffer.from(await doc.save());
  };
  const datosPdf = material ? await pdf() : Buffer.alloc(0);
  const original = "data:application/pdf;base64," + datosPdf.toString("base64");
  if (caso === "original") return <VisorFirmado consulta={filas[0].id} fecha={filas[0].fecha} copia={copia} url={original}
    fotos={[1,2].map(() => ({fecha:"2026-11-01T14:15:00Z",tipo:"image/png",url:foto}))} />;
  const modo = caso === "relato" || caso === "general" ? "general" : "historia";
  const archivos = caso === "anexos" || caso === "incompleto" ? [
    {dia:filas[0].fecha, tipo:"image/png", url:foto, bytes:imagen.length},
    {dia:filas[0].fecha, tipo:"application/pdf", url:original, bytes:caso === "incompleto" ? datosPdf.length + 1 : datosPdf.length},
  ] : [];
  const periodo={modo,desde:filas[0].fecha,hasta:"2026-11-30",empresa:uuid(51),total:filas.length,anexos:archivos.length} as const;
  const firma={examen:examenDeDocumento(d),org:"",trabajador:d.trabajador.id,consulta:filas[0].id,titulo:TITULOS_HISTORIA[modo],
    tipo:modo==="historia"?"hcl":"gral",revision:1,fecha:"2026-11-30",periodo,nombre:d.trabajador.nombre};
  return <PanelPeriodo firma={firma} archivos={archivos} filtros={<p>Vista de prueba · {firma.titulo}</p>}
    profesional={d.medico!} conFirma porRevisar={filas.flatMap((a,i) => permiteConfirmarSano(a)?[{posicion:i+1,fecha:a.fecha,motivo:a.motivo}]:[])}>
    <HojaPeriodo d={d} periodo={periodo} atenciones={filas} />
  </PanelPeriodo>;
}

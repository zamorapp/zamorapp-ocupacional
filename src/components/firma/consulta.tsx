"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCheck2, ShieldCheck } from "lucide-react";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { subirAdjunto } from "@/lib/preparar-archivo";
import { consentimientoExamen, camposCompletos, type Examen, MAX_NOTA_EXAMEN } from "@/lib/consentimiento-informe";
import { motivosFirma } from "@/lib/firma-presencial";
import { ZONA } from "@/lib/fecha";
import type { Adjunto } from "@/lib/adjuntos-tipos";
import { SolicitarFirma, type FirmaRecibida } from "./solicitar";

type Tipo = "consentimiento" | "asistencia";
type Datos = {
  orgId:string; trabajadorId:string; consultaId:string; fecha:string; nombre:string; cedula:string;
  examen: Examen; tipo: Tipo; originales:Adjunto[]; antes:()=>Promise<boolean>; ocupado:boolean;
};
const campos = [
  "Finalidad de la consulta y qué se hará",
  "Beneficios, riesgos y molestias previsibles",
  "Alternativas y consecuencias de no realizar la consulta",
  "Uso de la información y destinatarios autorizados",
];

// Una sola imagen indivisible, con el texto íntegro, su firma y la identificación
// de esta atención. Se archiva en privado y se imprime dentro de la consulta.
export async function bloqueConsentimiento(texto: string, firma: FirmaRecibida, consulta: string) {
  const lienzo = document.createElement("canvas");
  lienzo.width = 2160;
  lienzo.height = 1920;
  const g = lienzo.getContext("2d")!;
  g.scale(3, 3);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 720, 640);
  g.fillStyle = "#085b54";
  g.font = "bold 12px Arial";
  g.fillText("CONSENTIMIENTO INFORMADO", 2, 14);
  g.fillStyle = "#15201e";
  let y = 30;
  const parrafos = texto.split("\n");
  for (let i = 0; i < parrafos.length; i++) {
    const titulo = campos.includes(parrafos[i]);
    const frase = titulo ? parrafos[i] + ". " + parrafos[++i] : parrafos[i];
    g.font = "11.5px Arial";
    let linea = "";
    for (const palabra of frase.split(/\s+/)) {
      if (g.measureText(palabra).width > 712) throw Error("Revisa la longitud de las palabras.");
      const nueva = (linea + " " + palabra).trim();
      if (g.measureText(nueva).width > 712) {
        g.fillText(linea, 2, y);
        linea = palabra;
        y += 13;
      } else linea = nueva;
    }
    g.fillText(linea, 2, y);
    y += 14;
  }
  if (y + 65 > 640) throw Error("El consentimiento no cabe completo. Revisa el texto.");
  const img = new Image();
  img.src = firma.imagen;
  await img.decode();
  g.drawImage(img, 46, y - 9, 99, 50);
  g.fillRect(2, y + 41, 190, 1);
  g.font = "bold 10px Arial";
  g.fillText("Firma para el consentimiento", 23, y + 54);
  g.font = "10px Arial";
  const fecha = new Intl.DateTimeFormat("es-VE", { timeZone: ZONA, dateStyle: "short", timeStyle: "medium" }).format(firma.instante);
  g.fillText("Caracas · " + fecha + " · Control " + firma.numero, 207, y + 18);
  g.font = "9px monospace";
  g.fillText("Consulta " + consulta, 207, y + 34);
  g.fillText("SHA-256 " + firma.resumen, 207, y + 49);
  const final = document.createElement("canvas");
  final.width = lienzo.width;
  final.height = (y + 61) * 3;
  final.getContext("2d")!.drawImage(lienzo, 0, 0);
  const blob = await new Promise<Blob | null>(resolve => final.toBlob(resolve, "image/png"));
  if (!blob) throw Error("No se pudo preparar el consentimiento completo.");
  return new File([blob], "firma-presencial-consentimiento-" + firma.numero + ".png", { type: "image/png" });
}

export async function constanciaPrivada(tipo:Tipo, texto:string, firma:FirmaRecibida, consulta:string) {
  if (tipo === "consentimiento") return bloqueConsentimiento(texto, firma, consulta);
  // Una página aplanada. No se archiva el trazo por separado ni se agrega al perfil.
  const {PDFDocument}=await import("pdf-lib");
  const pdf=await PDFDocument.create();
  const c=document.createElement("canvas");c.width=1530;c.height=1980;
  const g=c.getContext("2d")!;g.scale(2.5,2.5);g.fillStyle="#ffffff";g.fillRect(0,0,612,792);
  g.fillStyle="#0c2949";g.font="bold 16px Arial";g.fillText("Zamor",44,46);g.fillStyle="#b34823";g.fillText("App",94,46);
  g.fillStyle="#03635d";g.font="bold 10px Arial";g.fillText("REGISTRO PRIVADO DE LA CONSULTA",342,46);
  g.fillRect(44,60,524,2);g.fillStyle="#0c2949";g.font="bold 18px Arial";g.fillText(motivosFirma[tipo],44,92);
  let y=119;
  const escribir=(linea:string)=>{
    if(y>589)throw Error("El texto excede el espacio de una hoja. Revísalo antes de pedir una nueva firma.");
    g.fillText(linea,44,y);y+=14;
  };
  for(const parrafo of texto.split("\n")){
    g.font=campos.includes(parrafo)?"bold 10.5px Arial":"10.5px Arial";
    let linea="";
    for(const palabra of parrafo.split(/\s+/)){
      if(g.measureText(palabra).width>520)throw Error("Hay una palabra demasiado larga. Revisa el texto.");
      const nueva=(linea+" "+palabra).trim();
      if(g.measureText(nueva).width>520){escribir(linea);linea=palabra;}else linea=nueva;
    }
    escribir(linea);y+=3;
  }
  const img = new Image();img.src=firma.imagen;await img.decode();
  g.drawImage(img,48,600,166,84);g.fillStyle="#0c2949";g.fillRect(44,687,176,1);
  g.font="bold 10px Arial";g.fillText("Firma de la persona atendida",44,703);
  g.font="10px Arial";g.fillText("Captura presencial · " + new Intl.DateTimeFormat("es-VE",{timeZone:ZONA,dateStyle:"short",timeStyle:"medium"}).format(firma.instante),267,660);
  g.fillText("Hora de Caracas · Control " + firma.numero,267,677);
  g.font="8px monospace";g.fillText("Consulta " + consulta,44,735);g.fillText("SHA-256 del contenido " + firma.resumen,44,750);
  const pag=pdf.addPage([612,792]);
  pag.drawImage(await pdf.embedPng(c.toDataURL("image/png")),{x:0,y:0,width:612,height:792});
  return new File([new Uint8Array(await pdf.save())],"firma-presencial-"+tipo+"-"+firma.numero+".pdf",{type:"application/pdf"});
}

// Solo para un acto independiente. La firma de cierre se pide siempre sobre
// las hojas definitivas, nunca a partir de uno de estos originales.
export function FirmasConsulta(p:Datos) {
  const router = useRouter();
  const [nota, editar] = useState("");
  const [guardada, anotar] = useState(false);
  const { tipo, examen } = p;
  const previo = tipo === "consentimiento";
  const quien = [p.nombre, "C.I. " + p.cedula, "Atención del " + p.fecha.split("-").reverse().join("/")].join(" · ");
  const propuesta = consentimientoExamen(examen, nota);
  const completo = !!p.nombre && !!p.cedula && !!examen.profesional && (!previo || camposCompletos(propuesta));
  const texto = previo
    ? [quien, ...propuesta, "Pude preguntar y entendí las respuestas. Autorizo libremente el examen físico descrito y puedo retirar mi consentimiento."].join("\n")
    : quien + "\nProfesional a cargo · " + examen.profesional +
      "\nConfirmo que recibí atención en la fecha indicada. Esta firma acredita mi asistencia. No autoriza divulgar información médica.";
  const ya = guardada || p.originales.some(a => a.consulta_id === p.consultaId && a.nombre.startsWith("firma-presencial-" + tipo + "-"));
  if (ya) return <p role="status" className="flex items-center gap-2 text-sm text-ok-texto">
    <FileCheck2 size={17}/>{motivosFirma[tipo]} · Original independiente en los archivos de esta consulta.</p>;
  return <details className="rounded-xl border bg-card p-3 text-sm">
    <summary className="cursor-pointer font-semibold"><ShieldCheck className="mr-2 inline size-4 text-primary"/>
      {previo ? "Antes del examen · Explicación y autorización" : "Solo acreditar asistencia por separado"}
    </summary>
    <div className="mt-3 space-y-3">
      {previo ? <>
        <p>Explica el examen antes de realizarlo y respeta la decisión de la persona. Si ya autorizó el examen, puede confirmar lo explicado con la firma final en Conclusiones. Usa esta firma previa solo si necesitas un original independiente.</p>
        <label className="block">Precisiones sobre la exploración (opcional)
          <textarea rows={2} maxLength={MAX_NOTA_EXAMEN} value={nota}
            onChange={e => editar(e.target.value.replace(/[\r\n\t]+/g, " "))}
            className="mt-1 block w-full rounded-lg border bg-background p-2" />
        </label>
      </> : <p>Este registro independiente no firma la historia clínica ni el informe. Para firmar todas las hojas juntas, usa la opción de cierre.</p>}
      {completo ? <p className="whitespace-pre-line rounded-lg bg-muted p-3">{texto}</p>
        : <p role="alert" className="text-alerta-texto">Revisa el nombre, la cédula, el profesional a cargo y el tipo de atención.</p>}
      <SolicitarFirma motivo={tipo} etiqueta={previo ? "Solicitar consentimiento previo" : "Firmar solo asistencia"}
        antes={p.antes} deshabilitado={p.ocupado || !completo}
        contexto={() => JSON.stringify([p.orgId,p.trabajadorId,p.consultaId,tipo,texto])} lectura={texto}
        confirmar={async firma => {
          const archivo = await constanciaPrivada(tipo,texto,firma,p.consultaId);
          await subirAdjunto(crearClienteNavegador(),{ orgId:p.orgId, trabajadorId:p.trabajadorId, consultaId:p.consultaId,
            descripcion:motivosFirma[tipo]+" · Firma presencial · "+firma.numero+(previo?" · "+p.consultaId:"") }, archivo);
          anotar(true);
          router.refresh();
        }}/>
    </div>
  </details>;
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCheck2, ShieldCheck } from "lucide-react";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { subirAdjunto } from "@/lib/preparar-archivo";
import { motivosFirma } from "@/lib/firma-presencial";
import { ZONA } from "@/lib/fecha";
import type { Adjunto } from "@/lib/adjuntos-tipos";
import { SolicitarFirma, type FirmaRecibida } from "./solicitar";

type Tipo = "consentimiento" | "asistencia";
type Datos = {
  orgId:string; trabajadorId:string; consultaId:string; fecha:string; nombre:string; cedula:string;
  medico:string; originales:Adjunto[]; antes:()=>Promise<boolean>; ocupado:boolean;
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

export function FirmasConsulta(p:Datos) {
  const router=useRouter();
  const [texto,editar]=useState<string[]>(campos.map(()=>""));
  const [guardadas,anotar]=useState<Tipo[]>([]);
  const quien=[p.nombre,"C.I. "+p.cedula,"Atención del "+p.fecha.split("-").reverse().join("/")].join(" · ")+"\nProfesional a cargo · "+p.medico;
  const contenido={
    asistencia:quien+"\nConfirmo que recibí atención en la fecha indicada. Esta firma acredita mi asistencia. No autoriza a divulgar información médica.",
    consentimiento:quien+"\n"+campos.map((t,i)=>t+"\n"+texto[i].trim()).join("\n")+
      "\nPude preguntar y entendí las respuestas. Autorizo al profesional a cargo a examinarme para evaluar mi salud dentro del alcance explicado. Puedo negarme o retirar mi consentimiento."+
      "\nEsta autorización se limita a lo explicado. No incluye procedimientos adicionales ni la entrega de mi historia clínica a la empresa.",
  };
  const listo=texto.every(s=>s.trim().length>=4&&!s.split(/\s+/).some(v=>v.length>60));
  function control(tipo:Tipo){
    const ya=guardadas.includes(tipo)||p.originales.some(a=>a.consulta_id===p.consultaId&&a.nombre.startsWith("firma-presencial-"+tipo+"-"));
    if(ya)return <p role="status" className="flex items-center gap-2 text-sm text-ok-texto"><FileCheck2 size={17}/>{motivosFirma[tipo]} · En los archivos de la consulta.</p>;
    const texto=contenido[tipo];
    return <SolicitarFirma motivo={tipo} etiqueta={tipo==="asistencia"?"Firmar asistencia":"Solicitar consentimiento"}
      antes={p.antes} deshabilitado={p.ocupado||!p.nombre||!p.cedula||!p.medico||(tipo==="consentimiento"&&!listo)}
      contexto={()=>JSON.stringify([p.orgId,p.trabajadorId,p.consultaId,tipo,texto])} lectura={texto}
      confirmar={async firma=>{
        const archivo=await constanciaPrivada(tipo,texto,firma,p.consultaId);
        await subirAdjunto(crearClienteNavegador(),{orgId:p.orgId,trabajadorId:p.trabajadorId,consultaId:p.consultaId,
          descripcion:motivosFirma[tipo]+" · Firma presencial · "+firma.numero+(tipo==="consentimiento"?" · "+p.consultaId:"")},archivo);
        anotar(prev=>[...prev,tipo]);if(tipo==="consentimiento")editar(campos.map(()=>""));
        router.refresh();
      }}/>;
  }
  const registrado=guardadas.includes("consentimiento")||p.originales.some(a=>a.consulta_id===p.consultaId&&a.nombre.startsWith("firma-presencial-consentimiento-"));
  return <section className="space-y-3 rounded-xl border bg-card p-4">
    <h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/>Firma del trabajador</h3>
    <p className="text-sm text-muted-foreground">Antes de examinar al trabajador, explícale el alcance y solicita su consentimiento. Al terminar, abre el informe para firmar juntos los documentos que revise. Puedes usar tu celular o el del trabajador.</p>
    {(!p.cedula||!p.medico||!p.nombre)&&<p className="text-sm text-alerta-texto">Completa el nombre, la cédula y el profesional a cargo antes de activar la firma.</p>}
    {registrado?control("consentimiento"):<details className="group rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">Consentimiento informado antes de la consulta</summary>
      <p className="mt-2 text-sm text-muted-foreground">Explica la atención concreta. Permite leer, preguntar y decidir libremente. Este borrador no se guarda hasta que ambos confirmen.</p>
      <div className="my-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{campos.map((t,i)=>
        <label key={t} className="space-y-1 text-sm">{t}
          <textarea rows={3} maxLength={210} value={texto[i]} onChange={e=>{const valor=e.target.value.replace(/\s*\n\s*/g," ");editar(v=>v.map((s,k)=>k===i?valor:s));}}
            className="block w-full rounded-lg border bg-background p-2"/>
        </label>)}</div>
      {control("consentimiento")}
    </details>}
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">Solo asistencia</summary>
      <p className="my-2 text-sm text-muted-foreground">Úsala solo para acreditar que acudió. Este trazo no se coloca en el informe, la constancia de atención ni el consentimiento.</p>
      {control("asistencia")}
    </details>
  </section>;
}

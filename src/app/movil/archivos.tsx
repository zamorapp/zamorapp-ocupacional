"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Motor } from "@/lib/movil/motor";

export function ArchivosMoviles({motor,id}:{motor:Motor;id:string}){
  const [ocupado,ocupar]=useState(false);
  const [nota,avisar]=useState("");
  const [abierto,abrir]=useState("");
  const copia=motor.archivoLocal(abierto);
  const [url,poner]=useState("");
  useEffect(()=>{
    if(!copia) return;
    const u=URL.createObjectURL(new Blob([Uint8Array.from(atob(copia.base64),c=>c.charCodeAt(0))],{type:copia.tipo}));
    poner(u);
    return ()=>{URL.revokeObjectURL(u);poner("");};
  },[copia]);
  const filas=[...motor.tabla("clinico.adjuntos").values()].filter(f=>f.trabajador_id===id);
  if(!filas.length)return null;
  const guardar=async(clave:string,quitar:boolean)=>{
    ocupar(true);avisar("");abrir("");
    try{
      await motor.cambiarArchivoLocal(clave,quitar);
      avisar(quitar?"Copia quitada del teléfono. Se conserva el original.":"Copia cifrada disponible sin internet.");
    }catch(e){avisar(e instanceof Error?e.message:"No se pudo guardar el archivo.");}
    finally{ocupar(false);}
  };
  return <details className="rounded-xl border bg-card p-3">
    <summary className="cursor-pointer font-semibold">Archivos sin conexión · {filas.length} adjuntos</summary>
    <p className="my-3 text-xs text-muted-foreground">Elige hasta cinco archivos en este teléfono. PDF, JPG o PNG de hasta 4 MB por archivo. El PIN protege las copias.</p>
    <p className="text-sm" role="status">{nota}</p>
    <ul className="divide-y">{filas.map(f=>{
      const clave=String(f.id);
      const disponible=!!motor.archivoLocal(clave);
      return <li key={clave} className="space-y-2 py-3 text-sm">
        <p className="break-all">{String(f.nombre??"Adjunto")}</p>
        <div className="flex flex-wrap gap-2">
          {disponible && <Button size="sm" onClick={()=>abrir(abierto===clave?"":clave)}>{abierto===clave?"Cerrar":"Abrir copia"}</Button>}
          <Button size="sm" variant="outline" disabled={ocupado} onClick={()=>void guardar(clave,disponible)}>{disponible?"Quitar del teléfono":"Guardar sin conexión"}</Button>
        </div>
        {copia && abierto===clave && url && (copia.tipo==="application/pdf"
          ? <iframe src={url} title="PDF guardado" className="h-96 w-full rounded-lg"/>
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={url} alt="Adjunto guardado" className="w-full rounded-lg"/>)}
      </li>;
    })}</ul>
  </details>;
}

"use client";

import { confirmar } from "@/components/app/confirmar";
import { useState } from "react";
import { gestionarInvitacion } from "./invitar";

export function Invitar({id}:{id?:string}){
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  const [espera,setEspera]=useState(false);
  return <form className="space-y-2" onSubmit={async e=>{
    e.preventDefault();
    const nombre=String(new FormData(e.currentTarget).get("empresa")??"");
    if(espera || (id && !await confirmar({titulo:"¿Retirar el acceso del encargado y sus enlaces individuales?",accion:"Retirar acceso",peligro:true})))return;
    setEspera(true);setError("");setUrl("");
    try{
      const r=await gestionarInvitacion(nombre,id);
      if(!r)setError("No se pudo confirmar el cambio. Actualiza la bandeja.");
      else if(!id)setUrl(r);
    }catch{setError("Comprueba tu conexión.");}
    finally{setEspera(false);}
  }}>
    {!id && <label className="block">Empresa invitada (opcional)<input placeholder="El encargado puede indicar la razón social" name="empresa" disabled={espera} onChange={()=>{setUrl("");setError("");}} minLength={2} maxLength={140} className="block w-full rounded-lg border bg-background p-2" /></label>}
    <button disabled={espera || !!url} className="rounded-lg border px-3 py-2 font-medium">{id?"Retirar acceso":"Generar enlace para el encargado"}</button>
    {url && <div className="space-y-2">
      <p>Envíalo solo al encargado. Copia el enlace antes de salir.</p>
      <input aria-label="Enlace del encargado" className="w-full rounded-lg bg-muted p-2" value={url} readOnly onFocus={e=>e.target.select()} />
      <button type="button" className="underline" onClick={()=>navigator.clipboard.writeText(url).then(()=>setError("Enlace copiado.")).catch(()=>setError("Selecciona el enlace para copiarlo."))}>Copiar enlace</button>
    </div>}
    <span role="status">{error}</span>
  </form>;
}

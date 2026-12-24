"use client";

import { useEffect, useState } from "react";
import { pedido } from "./acciones";

const perfil = ["Hematología completa", "Glicemia", "Creatinina", "Perfil lipídico"];
const campos = [
  ["nombres","Nombres","text"],["apellidos","Apellidos","text"],["nacimiento","Fecha de nacimiento","date"],
  ["cedula","Cédula","text"],["direccion","Dirección","text"],["correo","Correo electrónico","email"],["telefono","Teléfono","tel"],
];
const estilo = "mt-1 block w-full rounded-lg border bg-background p-3";
const boton = "rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60";

export function Solicitud(){
  const [info,setInfo] = useState<Awaited<ReturnType<typeof pedido>>>();
  const [clave,setClave] = useState("");
  const [aviso,setAviso] = useState("");
  const [espera,setEspera] = useState(false);
  const [salida,setSalida] = useState("");
  useEffect(()=>{
    const token=location.hash.slice(1);
    setClave(token);
    pedido(token,"ver",{}).then(setInfo).catch(()=>setInfo(null));
    const cambiar=()=>location.reload();
    window.addEventListener("hashchange",cambiar);
    return ()=>window.removeEventListener("hashchange",cambiar);
  },[]);
  if(info===undefined) return <p>Comprobando invitación…</p>;
  if(!info) return <p className="py-6">No pudimos abrir esta invitación. Comprueba tu conexión. Si ya completaste tus datos, no necesitas enviarlos de nuevo.</p>;
  const personal=info.individual;
  return <div className="space-y-5">
    <h1 className="mt-2 text-2xl font-bold">{personal?"Completa tus datos":"Solicitar una evaluación"}</h1>
    <p className="rounded-xl bg-muted p-4">{info.empresa}</p>
    {salida ? personal ? <p role="status">Datos recibidos por el servicio médico. Puedes cerrar esta página.</p> :
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Solicitud recibida para revisión</h2>
        <p>Si deseas que el trabajador complete sus datos, comparte solo este enlace individual por privado. Guárdalo antes de continuar.</p>
        <input className={estilo} aria-label="Enlace individual" readOnly value={salida} onFocus={e=>e.target.select()} />
        <button className={boton} onClick={()=>navigator.clipboard.writeText(salida).then(()=>setAviso("Enlace copiado.")).catch(()=>setAviso("Selecciona el enlace y cópialo."))}>Copiar enlace individual</button>
        <button className="block underline" onClick={()=>{setSalida("");setAviso("");}}>Solicitar para otro trabajador</button>
      </section> :
      <form autoComplete="off" className="space-y-4" onSubmit={async e=>{
        e.preventDefault();
        if(espera)return;
        const fd=new FormData(e.currentTarget);
        const datos:Record<string,unknown>={};
        for(const [k] of campos) datos[k]=String(fd.get(k)??"").trim();
        if(personal){
          datos.acepto=fd.has("acepto");
          datos.telefono=String(datos.telefono).replace(/[ ()-]/g,"");
          datos.cedula=String(datos.cedula).replace(/[. ]/g,"");
        }else{
          const otros=String(fd.get("otros")??"").split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
          const examenes=[...fd.getAll("examen"),...otros];
          if(!examenes.length)return setAviso("Selecciona o escribe al menos un examen.");
          datos.examenes=examenes;
        }
        setEspera(true);setAviso("");
        try{
          const res=await pedido(clave,personal?"completar":"pedir",datos);
          if(res?.duplicado)setAviso("Ya existe una solicitud con ese nombre. Consulta al servicio médico antes de repetirla.");
          else if(res?.ok || res?.enlace)setSalida(res.enlace||"ok");
          else setAviso("Revisa los campos y la vigencia del enlace. Si persiste, contacta al servicio médico.");
        }catch{setAviso("No se pudo confirmar la recepción. Revisa tu conexión.");}
        finally{setEspera(false);}
      }}>
        <p>{personal?"Los datos se remiten al servicio médico para coordinar la evaluación.":"Registra una solicitud por trabajador. El servicio médico revisará los exámenes antes de emitir una orden."}</p>
        {campos.slice(0,personal?7:2).map(([k,label,tipo])=><label key={k} className="block">{label}
          <input className={estilo} name={k} required type={tipo} maxLength={k==="direccion"?300:90} /></label>)}
        {personal?<label className="block"><input type="checkbox" required name="acepto" /> Autorizo el uso de estos datos para gestionar mi evaluación.</label>:
          <fieldset className="space-y-3 rounded-xl border p-4">
            <legend className="font-semibold">Perfil de laboratorio sugerido</legend>
            {perfil.map(x=><label key={x} className="block"><input type="checkbox" name="examen" defaultChecked value={x}/> {x}</label>)}
            <label className="block">Otros exámenes, separados por comas<textarea name="otros" maxLength={450} className={estilo}/></label>
          </fieldset>}
        <button className={boton} disabled={espera}>{espera?"Enviando…":personal?"Enviar mis datos":"Registrar solicitud"}</button>
      </form>}
    <p role="status">{aviso}</p>
  </div>;
}

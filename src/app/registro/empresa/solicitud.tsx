"use client";

import { useEffect, useState } from "react";
import { pedido } from "./acciones";

const tipos = [
  "Preempleo", "Prevacacional", "Postvacacional", "Egreso", "Periódica",
  "Reintegro laboral", "Revaloración ocupacional", "Cambio de puesto",
  "Consulta médica ocupacional", "Consulta médica general", "Evaluación especial", "Telemedicina",
];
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
  const [tipo,setTipo] = useState("");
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
        <button className="block underline" onClick={()=>{setSalida("");setAviso("");setTipo("");}}>Solicitar para otro trabajador</button>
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
          if (info.solicitarEmpresa) {
            for (const campo of ["razon_social","rif","telefono_empresa","direccion_empresa"]) {
              datos[campo]=String(fd.get(campo)??"").trim();
            }
            if (!datos.razon_social) return setAviso("Escribe la razón social de la empresa.");
          }
          const evaluacion = tipo === "Otra" ? String(fd.get("otra") ?? "").trim() : tipo;
          if (!evaluacion) return setAviso("Indica el tipo de evaluación.");
          datos.tipo_evaluacion = evaluacion;
          datos.cargo = String(fd.get("cargo") ?? "").trim();
          datos.departamento = String(fd.get("departamento") ?? "").trim();
          const otros=String(fd.get("otros")??"").split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
          const examenes=[...fd.getAll("examen"),...otros];
          if(!examenes.length)return setAviso("Selecciona o escribe al menos un examen.");
          datos.examenes=examenes;
        }
        setEspera(true);setAviso("");
        try{
          const res=await pedido(clave,personal?"completar":"pedir",datos);
          if(res?.duplicado)setAviso("Ya existe una solicitud con ese nombre. Consulta al servicio médico antes de repetirla.");
          else if(res?.ok || res?.enlace){
            if(res.enlace && info.solicitarEmpresa) setInfo({...info,empresa:String(datos.razon_social),solicitarEmpresa:false});
            setSalida(res.enlace||"ok");
          }
          else setAviso("Revisa los campos y la vigencia del enlace. Si persiste, contacta al servicio médico.");
        }catch{setAviso("No se pudo confirmar la recepción. Revisa tu conexión.");}
        finally{setEspera(false);}
      }}>
        <p>{personal?"Los datos se remiten al servicio médico para coordinar la evaluación.":"Registra una solicitud por trabajador. El servicio médico revisará los exámenes antes de emitir una orden."}</p>
        {!personal && info.solicitarEmpresa && <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
          <legend className="font-semibold">Datos de la empresa</legend>
          <p className="text-sm">Solo en la primera solicitud. El servicio médico revisará estos datos antes de registrar la empresa.</p>
          <label className="block">Razón social
            <input className={estilo} name="razon_social" required minLength={2} maxLength={140}
              defaultValue={info.empresa==="Empresa por identificar"?"":info.empresa} />
          </label>
          <label className="block">RIF (opcional)
            <input className={estilo} name="rif" placeholder="J-12345678-9" pattern="[JjGgVvEePpCc]\x2d?[0-9]{8}\x2d?[0-9]" maxLength={12}/>
          </label>
          <label className="block">Teléfono de la empresa (opcional)
            <input className={estilo} name="telefono_empresa" type="tel" maxLength={30}/>
          </label>
          <label className="block">Dirección de la empresa (opcional)
            <input className={estilo} name="direccion_empresa" maxLength={250}/>
          </label>
        </fieldset>}
        {!personal && <h2 className="text-lg font-semibold">Datos del trabajador</h2>}
        {campos.slice(0,personal?7:2).map(([k,label,tipo])=><label key={k} className="block">{label}
          <input className={estilo} name={k} required type={tipo} maxLength={k==="direccion"?300:90} /></label>)}
        {personal?<label className="block"><input type="checkbox" required name="acepto" /> Autorizo el uso de estos datos para gestionar mi evaluación.</label>:
          <>
          <label className="block">Tipo de evaluación
            <select className={estilo} required name="tipo_evaluacion" value={tipo} onChange={e=>setTipo(e.target.value)}>
              <option value="">Selecciona una evaluación</option>
              {tipos.map(t=><option key={t}>{t}</option>)}
              <option>Otra</option>
            </select>
          </label>
          {tipo==="Otra" && <label className="block">Especifica la evaluación
            <input className={estilo} name="otra" maxLength={100} required />
          </label>}
          <label className="block">Cargo actual o por ocupar (opcional)
            <input className={estilo} name="cargo" maxLength={120} />
          </label>
          <label className="block">Departamento o área (opcional)
            <input className={estilo} name="departamento" maxLength={120} />
          </label>
          <fieldset className="space-y-3 rounded-xl border p-4">
            <legend className="font-semibold">Perfil de laboratorio sugerido</legend>
            {perfil.map(x=><label key={x} className="block"><input type="checkbox" name="examen" defaultChecked value={x}/> {x}</label>)}
            <label className="block">Otros exámenes, separados por comas<textarea name="otros" maxLength={450} className={estilo}/></label>
          </fieldset></>}
        <button className={boton} disabled={espera}>{espera?"Enviando…":personal?"Enviar mis datos":"Registrar solicitud"}</button>
      </form>}
    <p role="status">{aviso}</p>
  </div>;
}

"use client";

import { useEffect, useState } from "react";
import { pedido } from "./acciones";

const tipos = [
  "Preempleo", "Prevacacional", "Postvacacional", "Egreso", "Periódica",
  "Reintegro laboral", "Revaloración ocupacional", "Cambio de puesto",
  "Consulta médica ocupacional", "Consulta médica general", "Evaluación especial", "Telemedicina",
];
const perfil = [
  ["Hematología completa", "Evalúa las células de la sangre. Puede mostrar signos de anemia o cambios compatibles con infecciones que el examen físico por sí solo no detecta."],
  ["Glicemia", "Mide el azúcar en sangre y orienta sobre alteraciones del metabolismo de la glucosa."],
  ["Urea", "Ayuda a valorar la eliminación de desechos por los riñones. La hidratación y la alimentación también influyen."],
  ["Creatinina", "Ayuda a estimar qué tan bien filtran la sangre los riñones."],
  ["Perfil lipídico", "Mide colesterol y triglicéridos para valorar el riesgo cardiovascular."],
  ["Examen de orina", "Puede revelar proteínas, sangre u otros hallazgos que orientan sobre alteraciones renales o una posible infección urinaria."],
  ["TGO (AST)", "Transaminasa que puede aumentar por lesión del hígado o del músculo."],
  ["TGP (ALT)", "Transaminasa que ayuda a detectar lesión de las células del hígado."],
];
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
  const [laboratorio,setLaboratorio] = useState(false);
  const [lista,setLista] = useState("");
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
        {lista && <div className="space-y-2">
          <p>Lista para consultar al laboratorio. Solo incluye los estudios del perfil marcados. Revisa por separado cualquier otro examen.</p>
          <textarea className={estilo} aria-label="Lista para laboratorio" readOnly rows={6} value={lista} onFocus={e=>e.target.select()} />
          <button type="button" className={boton} onClick={()=>navigator.clipboard.writeText(lista).then(()=>setAviso("Lista copiada.")).catch(()=>setAviso("Selecciona la lista y cópiala."))}>Copiar lista para laboratorio</button>
        </div>}
        <p>Si deseas que el trabajador complete sus datos, comparte solo este enlace individual por privado. Guárdalo antes de continuar.</p>
        <input className={estilo} aria-label="Enlace individual" readOnly value={salida} onFocus={e=>e.target.select()} />
        <button className={boton} onClick={()=>navigator.clipboard.writeText(salida).then(()=>setAviso("Enlace copiado.")).catch(()=>setAviso("Selecciona el enlace y cópialo."))}>Copiar enlace individual</button>
        <button className="block underline" onClick={()=>{setSalida("");setAviso("");setTipo("");setLista("");setLaboratorio(false);}}>Solicitar para otro trabajador</button>
      </section> :
      <form autoComplete="off" className="space-y-4" onSubmit={async e=>{
        e.preventDefault();
        if(espera)return;
        const fd=new FormData(e.currentTarget);
        const datos:Record<string,unknown>={parcial:true};
        for(const [k] of campos) datos[k]=String(fd.get(k)??"").trim();
        if(personal && !campos.some(([k])=>datos[k])) return setAviso("Indica al menos un dato personal.");
        if(personal){
          datos.acepto=fd.has("acepto");
          datos.telefono=String(datos.telefono).replace(/[ ()-]/g,"");
          datos.cedula=String(datos.cedula).replace(/[. ]/g,"");
        }else{
          if (info.solicitarEmpresa) {
            for (const campo of ["razon_social","rif","telefono_empresa","direccion_empresa"]) {
              datos[campo]=String(fd.get(campo)??"").trim();
            }

          }
          const evaluacion = tipo === "Otra" ? String(fd.get("otra") ?? "").trim() : tipo;

          datos.tipo_evaluacion = evaluacion;
          datos.cargo = String(fd.get("cargo") ?? "").trim();
          datos.departamento = String(fd.get("departamento") ?? "").trim();
          const otros=String(fd.get("otros")??"").split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
          const examenes=[...fd.getAll("examen"),...otros];
          if(!Object.entries(datos).some(([k,v])=>k!=="parcial" && v)) return setAviso("Indica algún dato de la empresa o del trabajador.");
          if(examenes.length>16 || examenes.some(x=>String(x).length<2 || String(x).length>120)) return setAviso("Usa hasta 16 exámenes de 2 a 120 caracteres cada uno.");
          datos.examenes=examenes;
        }
        setEspera(true);setAviso("");
        try{
          const res=await pedido(clave,personal?"completar":"pedir",datos);
          if(res?.duplicado)setAviso("Ya existe una solicitud con ese nombre. Consulta al servicio médico antes de repetirla.");
          else if(res?.ok || res?.enlace){
            const seleccion=perfil.filter(([x])=>fd.getAll("examen").includes(x)).map(([x])=>"• "+x);
            if(res.enlace && seleccion.length) setLista(["Solicitud de información al laboratorio", ...seleccion,"Pendiente de revisión médica. Esta lista no es una orden médica."].join("\n"));
            if(res.enlace && info.solicitarEmpresa && datos.razon_social) setInfo({...info,empresa:String(datos.razon_social),solicitarEmpresa:false});
            setSalida(res.enlace||"ok");
          }
          else setAviso("Revisa los campos y la vigencia del enlace. Si persiste, contacta al servicio médico.");
        }catch{setAviso("No se pudo confirmar la recepción. Revisa tu conexión.");}
        finally{setEspera(false);}
      }}>
        <p>{personal?"Los datos se remiten al servicio médico para coordinar la evaluación.":"Registra una solicitud por trabajador. El servicio médico revisará los exámenes antes de emitir una orden."}</p>
        <p className="text-sm text-muted-foreground">Completa lo que conozcas. Los datos faltantes quedarán pendientes para revisión.</p>
        {!personal && info.solicitarEmpresa && <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
          <legend className="font-semibold">Datos de la empresa</legend>
          <p className="text-sm">Para identificar a la empresa. El servicio médico revisará estos datos antes de registrar la empresa.</p>
          <label className="block">Razón social
            <input className={estilo} name="razon_social" minLength={2} maxLength={140}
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
        {campos.map(([k,label,tipo])=><label key={k} className="block">{label}
          <input className={estilo} name={k} type={tipo} maxLength={k==="direccion"?300:k==="telefono"?40:k==="cedula"?20:90} /></label>)}
        {personal?<label className="block"><input type="checkbox" required name="acepto" /> Autorizo el uso de estos datos para gestionar mi evaluación.</label>:
          <>
          <label className="block">Tipo de evaluación
            <select className={estilo} name="tipo_evaluacion" value={tipo} onChange={e=>setTipo(e.target.value)}>
              <option value="">Selecciona una evaluación</option>
              {tipos.map(t=><option key={t}>{t}</option>)}
              <option>Otra</option>
            </select>
          </label>
          {tipo==="Otra" && <label className="block">Especifica la evaluación
            <input className={estilo} name="otra" maxLength={100} />
          </label>}
          <label className="block">Cargo actual o por ocupar (opcional)
            <input className={estilo} name="cargo" maxLength={120} />
          </label>
          <label className="block">Departamento o área (opcional)
            <input className={estilo} name="departamento" maxLength={120} />
          </label>
          <fieldset className="space-y-3 rounded-xl border p-4">
            <legend className="font-semibold">Laboratorio</legend>
            <label className="block"><input type="checkbox" checked={laboratorio} onChange={e=>setLaboratorio(e.target.checked)} /> Solicitar exámenes de laboratorio</label>
            {laboratorio && <>
              <p className="font-semibold">Perfil sugerido</p>
              <p className="text-sm">Ajusta la selección. El médico decidirá qué corresponde según el puesto, las exposiciones y la valoración individual. Un resultado aislado no confirma un diagnóstico.</p>
              {perfil.map(([x,detalle],i)=><div key={x}>
                {i===6 && <h3 className="mb-2 font-semibold">Evaluación hepática opcional</h3>}
                <label className="block"><input type="checkbox" name="examen" defaultChecked={i<6} value={x}/> {x}
                  <span className="block text-sm text-muted-foreground">{detalle}</span>
                </label>
              </div>)}
              <label className="block">Otros exámenes, separados por comas<textarea name="otros" maxLength={450} className={estilo}/></label>
              <p className="text-sm">Al registrar podrás copiar los estudios seleccionados sin datos personales. Referencia · <a href="https://medlineplus.gov/spanish/pruebas-de-laboratorio/" target="_blank" rel="noreferrer" className="underline">MedlinePlus</a></p>
            </>}
          </fieldset></>}
        <button className={boton} disabled={espera}>{espera?"Enviando…":personal?"Enviar mis datos":"Registrar solicitud"}</button>
      </form>}
    <p role="status">{aviso}</p>
  </div>;
}

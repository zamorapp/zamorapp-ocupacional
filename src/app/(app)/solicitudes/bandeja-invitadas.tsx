import { crearClienteServidor } from "@/lib/supabase/server";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { ahora } from "@/lib/fecha";
import { FormEmpresa } from "../empresas/nueva-empresa";
import { Invitar } from "./invitada";

type Datos = Record<"nombres"|"apellidos"|"cedula"|"nacimiento"|"direccion"|"correo"|"telefono",string>;
type Pedido = {id:string;nombres:string;apellidos:string;tipo_evaluacion:string|null;cargo:string|null;departamento:string|null;examenes:string[];aportados:Datos|null;datos:Datos|null};
export async function Invitadas({org}:{org:string}){
  if(process.env.NEXT_PUBLIC_ESCRITORIO==="1") return <a href={URL_PUBLICA+"/solicitudes#invitadas"} target="_blank" rel="noreferrer" className="underline">Empresas invitadas · abrir bandeja web</a>;
  const db=await crearClienteServidor();
  const {data,error}=await db.from("invitaciones_evaluacion").select("id,empresa,razon_social,rif,telefono_empresa,direccion_empresa,vence,anulada,pedidos_evaluacion(id,nombres,apellidos,tipo_evaluacion,cargo,departamento,examenes,aportados,datos)").eq("org_id",org).order("vence",{ascending:false});
  if(error)return <p>No se pudo cargar la bandeja de empresas invitadas.</p>;
  return <section id="invitadas" className="space-y-4 rounded-xl border bg-card p-4">
    <h2 className="text-lg font-semibold">Empresas invitadas · solicitudes de evaluación</h2>
    <p className="text-sm">Genera un enlace por empresa, aunque aún no esté registrada. El encargado puede indicar sus datos sin cuenta de RR. HH. El encargado puede registrar hasta 100 solicitudes. Todos sus enlaces caducan juntos a los siete días. Revisa los datos antes de registrar una atención.</p>
    <Invitar />
    {data?.map(i=><details key={i.id} className="border-t py-2">
      <summary className="cursor-pointer">{i.razon_social ?? i.empresa} · {i.pedidos_evaluacion.length} solicitudes · {i.anulada?"Acceso retirado":"Vencimiento "+new Date(i.vence).toLocaleString("es-VE",{timeZone:"America/Caracas"})}</summary>
      {(i.razon_social || i.pedidos_evaluacion.length>0) && <div className="my-3 space-y-2 break-words">
        <p>Datos aportados por el encargado · {i.empresa}</p>
        <p>{[i.razon_social || "Razón social pendiente", i.rif || "RIF pendiente", i.telefono_empresa || "Teléfono pendiente", i.direccion_empresa || "Dirección pendiente"].filter(Boolean).join(" · ")}</p>
        <FormEmpresa habilitado propuesta={{nombre:i.razon_social ?? (i.empresa==="Empresa por identificar"?"":i.empresa),rif:i.rif,telefono:i.telefono_empresa,direccion:i.direccion_empresa,
          areas:[...new Set((i.pedidos_evaluacion as Pedido[]).flatMap(p=>p.departamento?[p.departamento]:[]))]}} />
      </div>}
      {!i.anulada && Date.parse(i.vence)>ahora() && <Invitar id={i.id}/>}
      {(i.pedidos_evaluacion as Pedido[]).map(p=><article key={p.id} className="my-3 break-words rounded-lg bg-muted p-3">
        <ResumenPedido pedido={p}/>
      </article>)}
    </details>)}
  </section>;
}

function ResumenPedido({pedido:p}:{pedido:Pedido}){
  const datos={nombres:p.nombres,apellidos:p.apellidos,...p.aportados,...p.datos};
  const pendientes=[!datos.nombres && "Nombres", !datos.apellidos && "Apellidos", !datos.cedula && "Cédula",
    !datos.nacimiento && "Nacimiento", !datos.direccion && "Dirección", !datos.telefono && "Teléfono",
    !datos.correo && "Correo", !p.tipo_evaluacion && "Evaluación", !p.cargo && "Cargo", !p.departamento && "Departamento"].filter(Boolean);
  return <>
    <strong>{[datos.nombres,datos.apellidos].filter(Boolean).join(" ") || "Identificación pendiente"}</strong>
    {p.tipo_evaluacion && <p>Evaluación solicitada · {p.tipo_evaluacion}</p>}
    {p.cargo && <p>Cargo · {p.cargo}</p>}
    {p.departamento && <p>Departamento · {p.departamento}</p>}
    <p>{p.examenes.length?"Exámenes · "+p.examenes.join(" · "):"Sin exámenes solicitados"}</p>
    {pendientes.length>0 && <p className="font-medium">Pendiente · {pendientes.join(" · ")}</p>}
    <details><summary>Revisar datos recibidos</summary>
      <p>Encargado · {[p.nombres,p.apellidos,p.aportados?.cedula,p.aportados?.nacimiento,p.aportados?.direccion,p.aportados?.telefono,p.aportados?.correo].filter(Boolean).join(" · ") || "Sin datos personales"}</p>
      {p.datos && <p>Trabajador · {[p.datos.nombres,p.datos.apellidos,p.datos.cedula,p.datos.nacimiento,p.datos.direccion,p.datos.telefono,p.datos.correo].filter(Boolean).join(" · ")}</p>}
    </details>
  </>;
}

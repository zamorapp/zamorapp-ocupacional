import { crearClienteServidor } from "@/lib/supabase/server";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { ahora } from "@/lib/fecha";
import { Invitar } from "./invitada";

type Datos = Record<"nombres"|"apellidos"|"cedula"|"nacimiento"|"direccion"|"correo"|"telefono",string>;
type Pedido = {id:string;nombres:string;apellidos:string;examenes:string[];datos:Datos|null};
export async function Invitadas({org}:{org:string}){
  if(process.env.NEXT_PUBLIC_ESCRITORIO==="1") return <a href={URL_PUBLICA+"/solicitudes#invitadas"} target="_blank" rel="noreferrer" className="underline">Empresas invitadas · abrir bandeja web</a>;
  const db=await crearClienteServidor();
  const {data,error}=await db.from("invitaciones_evaluacion").select("id,empresa,vence,anulada,pedidos_evaluacion(id,nombres,apellidos,examenes,datos)").eq("org_id",org).order("vence",{ascending:false});
  if(error)return <p>No se pudo cargar la bandeja de empresas invitadas.</p>;
  return <section id="invitadas" className="space-y-4 rounded-xl border bg-card p-4">
    <h2 className="text-lg font-semibold">Empresas invitadas · solicitudes de evaluación</h2>
    <p className="text-sm">Sin cuenta de RR. HH. El encargado puede registrar hasta 100 solicitudes. Todos sus enlaces caducan juntos a los siete días. Revisa los datos antes de registrar una atención.</p>
    <Invitar />
    {data?.map(i=><details key={i.id} className="border-t py-2">
      <summary className="cursor-pointer">{i.empresa} · {i.pedidos_evaluacion.length} solicitudes · {i.anulada?"Acceso retirado":"Vencimiento "+new Date(i.vence).toLocaleString("es-VE",{timeZone:"America/Caracas"})}</summary>
      {!i.anulada && Date.parse(i.vence)>ahora() && <Invitar id={i.id}/>}
      {(i.pedidos_evaluacion as Pedido[]).map(p=><article key={p.id} className="my-3 break-words rounded-lg bg-muted p-3">
        <strong>{p.nombres} {p.apellidos}</strong>
        <p>{p.examenes.join(" · ")}</p>
        {p.datos?<details><summary>Datos recibidos · revisar</summary>
          <p>{p.datos.nombres} {p.datos.apellidos} · {p.datos.cedula} · Nacimiento {p.datos.nacimiento}</p>
          <p>{p.datos.direccion} · {p.datos.telefono} · {p.datos.correo}</p>
        </details>:<p>Datos personales pendientes</p>}
      </article>)}
    </details>)}
  </section>;
}

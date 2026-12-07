import type { Metadata } from "next";
import { MarcoEnlace, TarjetaEnlace } from "@/components/enlace/marco-enlace";
import { clienteAnonimo } from "@/lib/supabase/anonimo";
import { hoyCaracas } from "@/lib/fecha";
import { horarioOrden, type HorarioOrden } from "@/lib/orden-individual";
import { FormularioRegistrado } from "../../[token]/formulario";

export const metadata: Metadata = { title: "Orden de evaluación", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

type Orden = HorarioOrden & { nombre: string; motivo: string | null; empresa: string; faltan: string[] | null; completado: boolean; verificar: boolean };

export default async function OrdenIndividual({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = /^[0-9a-f]{64}$/.test(token) ? clienteAnonimo() : null;
  const o = db ? (await db.rpc("ver_orden_individual", { p_token: token })).data as Orden | null : null;
  const h = o && horarioOrden(o);
  return <MarcoEnlace servicio="Orden de evaluación" subtitulo="Información individual">
    {!o || !h ? <TarjetaEnlace>Orden no disponible. Si la cita sigue vigente, solicite otro enlace.</TarjetaEnlace> : <>
      <TarjetaEnlace className="space-y-3">
        <p className="text-sm font-medium text-primary">{h.numero} · {o.empresa}</p>
        <h1 className="text-xl font-semibold">{o.nombre}, {o.motivo || "evaluación ocupacional"}</h1>
        <p>{o.telemedicina ? "Modalidad · Telemedicina" : "Modalidad · Presencial"}</p>
        {o.telemedicina && <p className="text-sm text-muted-foreground">Coordine la llamada o videollamada con el servicio médico.</p>}
        <p className="text-lg font-semibold">{h.estado}</p>
        <p>{o.confirmada ? "Atención" : "Horario solicitado"} · {h.fecha} · {h.hora}</p>
        {!o.confirmada && <p className="text-sm text-muted-foreground">Espere la confirmación del servicio médico. Abra este enlace de nuevo para consultar el horario actualizado.</p>}
      </TarjetaEnlace>
      {!!o.faltan?.length && <FormularioRegistrado orden token={token} hoy={hoyCaracas()} faltan={o.faltan} verificar={o.verificar} />}
      {o.completado && <TarjetaEnlace>Datos guardados. Su cita sigue vinculada a esta orden.</TarjetaEnlace>}
      {o.faltan?.length === 0 && <TarjetaEnlace>Su ficha está completa.</TarjetaEnlace>}
    </>}
  </MarcoEnlace>;
}

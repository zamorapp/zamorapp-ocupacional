import { notFound } from "next/navigation";
import { hoyCaracas } from "@/lib/fecha";
import { fechaConstanciaTexto, fechaConstanciaValida, fechasPrestacionValidas } from "@/lib/constancia-servicios";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { BarraImpresion } from "../../barra";
import { CasillaSello, Hoja, Marca } from "../../componentes";
import { emitirConstanciaServicios } from "./acciones";

const fecha = (x?: string) => x && fechaConstanciaValida(x) ? x : "";
const estados: Record<string, string> = {
  enviada: "Constancia enviada al portal de Seguridad Laboral.",
  fechas: "Revisa las fechas del documento.",
  solicitud: "La solicitud ya fue respondida o no está disponible.",
  firma: "Activa y carga tu firma en Mi perfil profesional para enviar desde aquí.",
  pdf: "No se pudo generar o guardar la constancia. Intenta de nuevo.",
};

export default async function PrestacionServicios({ params, searchParams }: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ emision?: string; desde?: string; hasta?: string; solicitud?: string; resultado?: string }>;
}) {
  const [sesion, { empresa }, datos] = await Promise.all([obtenerSesion(), params, searchParams]);
  if (sesion.demo || !sesion.orgId || !["administrador", "gerente_medico"].includes(sesion.rol ?? "")) notFound();
  const supabase = await crearClienteServidor();
  const [{ data: cliente }, { data: medico }, { data: imagenes }] = await Promise.all([
    supabase.from("empresas").select("razon_social, rif").eq("id", empresa).eq("org_id", sesion.orgId).eq("es_particular", false).maybeSingle(),
    supabase.from("perfiles").select("nombre_completo, cedula, especialidad, mpps, registro_inpsasel, mostrar_firma, mostrar_sello").eq("id", sesion.usuarioId).maybeSingle(),
    supabase.rpc("firma_sello", { p_usuario: sesion.usuarioId }).maybeSingle<{ firma_url: string | null; sello_url: string | null }>(),
  ]);
  if (!cliente) notFound();
  const nombre = medico?.nombre_completo?.trim();
  const cedula = medico?.cedula?.trim();
  const emision = datos.emision === undefined ? hoyCaracas() : fecha(datos.emision);
  const desde = fecha(datos.desde);
  const hasta = fecha(datos.hasta);
  const intervaloValido = fechasPrestacionValidas(emision, desde, datos.hasta ?? "", hoyCaracas());
  const listo = Boolean(nombre && cedula && intervaloValido);
  const especialidad = medico?.especialidad?.trim().replace(/^especialista en\s+/i, "") || "salud ocupacional y medicina del trabajo";
  const firma = medico?.mostrar_firma !== false ? imagenes?.firma_url : null;
  const sello = medico?.mostrar_sello !== false ? imagenes?.sello_url : null;

  return (
    <>
      <BarraImpresion volver={`/empresas/${empresa}`} titulo="Constancia de prestación de servicios" bloqueado={!listo} ocultarFecha />
      <form className="mx-auto grid max-w-3xl grid-cols-1 gap-3 px-4 py-4 print:hidden sm:grid-cols-3">
        {datos.solicitud && <input type="hidden" name="solicitud" value={datos.solicitud} />}
        <label className="grid gap-1 text-sm">Fecha de emisión<input className="rounded-md border p-2" type="date" required name="emision" defaultValue={emision} /></label>
        <label className="grid gap-1 text-sm">Inicio de la prestación<input className="rounded-md border p-2" type="date" required name="desde" defaultValue={desde} /></label>
        <label className="grid gap-1 text-sm">Fin de la prestación (opcional)<input className="rounded-md border p-2" type="date" name="hasta" defaultValue={hasta} /></label>
        <button className="w-fit rounded-lg bg-primary px-4 py-2 text-primary-foreground sm:col-span-3">Actualizar vista previa</button>
        {(!nombre || !cedula) && <p className="text-sm sm:col-span-3">Completa el nombre y la cédula en Mi perfil profesional.</p>}
        {datos.desde && !intervaloValido && <p role="status" className="text-sm sm:col-span-3">El inicio debe ser igual o anterior al fin. La emisión debe corresponder al fin de la prestación o a una fecha posterior.</p>}
      </form>
      {datos.resultado && estados[datos.resultado] && <p className="mx-auto max-w-3xl px-4 pb-3 text-sm print:hidden" role="status">{estados[datos.resultado]}</p>}
      {listo && datos.solicitud && datos.resultado !== "enviada" && (
        <form action={emitirConstanciaServicios} className="mx-auto max-w-3xl px-4 pb-4 print:hidden">
          {Object.entries({ empresa, solicitud: datos.solicitud, emision, desde, hasta }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <button className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50" disabled={!firma}>Enviar constancia al solicitante</button>
          {!firma && <p className="mt-2 text-sm">Activa tu firma en Mi perfil profesional para enviar el PDF.</p>}
        </form>
      )}
      {listo && (
        <Hoja>
          <article className="space-y-6 text-[11pt] leading-relaxed">
            <header className="space-y-2">
              <Marca nombre={sesion.organizacion} logo={null} />
              <p className="font-semibold">{sesion.organizacion}</p>
              <h1 className="text-2xl font-semibold">Constancia de prestación de servicios</h1>
              <p><strong>{cliente.razon_social}</strong>{cliente.rif && <> · RIF {cliente.rif}</>}</p>
            </header>
            <p>Yo, <strong>{nombre}</strong>, titular de la cédula de identidad n.º {cedula}, especialista en {especialidad}, hago constar que presté servicios profesionales en materia de seguridad y salud en el trabajo para <strong>{cliente.razon_social}</strong>, en calidad de médico encargado.</p>
            <p>{hasta ? <>Período de prestación del <strong>{fechaConstanciaTexto(desde)}</strong> al <strong>{fechaConstanciaTexto(hasta)}</strong>.</> : <>La prestación de servicios comenzó el <strong>{fechaConstanciaTexto(desde)}</strong>.</>}</p>
            <p>Las actividades comprenden las evaluaciones médico-ocupacionales, el seguimiento de la salud de los trabajadores y el apoyo técnico en la prevención y vigilancia de la salud laboral, conforme al alcance del servicio convenido con la empresa.</p>
            <p>Se expide la presente constancia a solicitud de la parte interesada el <strong>{fechaConstanciaTexto(emision)}</strong>.</p>
            <div className="flex flex-wrap items-center gap-5 pt-5">
              <div>
                <div className="relative h-14 w-56 border-b">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {firma && <img alt="Firma del médico encargado" src={firma} className="absolute inset-x-0 bottom-0 mx-auto max-h-full max-w-full object-contain" />}
                </div>
                <p className="pt-1"><strong>{nombre}</strong></p>
                <p>Médico encargado</p>
                {(medico?.mpps || medico?.registro_inpsasel) && <p>{[medico.mpps && `MPPS ${medico.mpps}`, medico.registro_inpsasel && `INPSASEL ${medico.registro_inpsasel}`].filter(Boolean).join(" · ")}</p>}
              </div>
              <CasillaSello imagen={sello} />
            </div>
          </article>
        </Hoja>
      )}
    </>
  );
}

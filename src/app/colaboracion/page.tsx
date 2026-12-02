import Link from "next/link";
import { salir } from "@/components/app/acciones";
import { crearClienteServidor } from "@/lib/supabase/server";
import { TIPOS_SOLICITUD_SEGURIDAD, type AlcanceColaborador, type ConsultaColaborador, type MotivoColaborador, type TrabajadorColaborador } from "@/lib/colaboracion";
import { firmarConsultaRemota, guardarConsultaRemota, solicitarDesdeSeguridad } from "./acciones";
import { CamposDocumentos, type BorradorDocumentos } from "./campos-documentos";

const campo = "w-full rounded-lg border bg-background p-2.5";
const boton = "rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground";
const mensajes: Record<string, string> = {
  "consulta-error": "No se guardó la consulta. Revisa los campos y confirma que el trabajador siga en tu ámbito.",
  "consulta-ok": "Consulta guardada.",
  "solicitud-error": "No se registró la solicitud. Revisa el tipo y el detalle.",
  "solicitud-ok": "Solicitud registrada para el servicio médico.",
  "firma-incompleta": "Completa tu nombre, cédula, número MPPS y firma en Perfil profesional.",
  "firma-error": "No se pudo firmar esta consulta. Revisa tu asignación.",
};

export default async function Colaboracion({ searchParams }: { searchParams: Promise<{ alcance?: string; trabajador?: string; buscar?: string; resultado?: string }> }) {
  const params = await searchParams;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("mis_alcances_colaborador");
  const alcances = (data ?? []) as AlcanceColaborador[];
  const alcance = alcances.find((a) => a.id === params.alcance) ?? alcances[0];
  const seleccion = params.trabajador ?? "";
  const buscar = (params.buscar ?? "").slice(0, 100);
  let trabajadores: TrabajadorColaborador[] = [];
  let trabajador: TrabajadorColaborador | undefined;
  let consultas: ConsultaColaborador[] = [];
  let modulos: string[] = [];
  let motivos: MotivoColaborador[] = [];
  let externas: { adjunto: string; trabajador: string; fecha: string; profesional: string; documento: string }[] = [];
  let solicitudes: { id: string; tipo: string; estado: string; archivo: string | null }[] = [];
  if (alcance?.rol === "seguridad") {
    const { data } = await supabase.rpc("mis_solicitudes_colaborador", { p_alcance: alcance.id });
    solicitudes = data ?? [];
  }
  if (alcance?.rol === "medico") {
    const [lista, ficha, permisos, catalogo, historicas] = await Promise.all([
      supabase.rpc("trabajadores_colaborador", { p_alcance: alcance.id, p_buscar: buscar }),
      seleccion ? supabase.rpc("trabajadores_colaborador", { p_alcance: alcance.id, p_trabajador: seleccion }) : Promise.resolve({ data: null }),
      supabase.rpc("modulos_colaboracion"),
      supabase.rpc("motivos_colaborador", { p_acceso: alcance.id }),
      alcance.contrato ? supabase.rpc("historico_externo_colaborador", { p_alcance: alcance.id }) : Promise.resolve({ data: [] }),
    ]);
    externas = historicas.data ?? [];
    modulos = ((permisos.data ?? []) as { id: string; modulos: string[] }[]).find((p) => p.id === alcance.id)?.modulos ?? [];
    motivos = (catalogo.data ?? []) as MotivoColaborador[];
    trabajadores = (lista.data ?? []) as TrabajadorColaborador[];
    trabajador = (ficha.data as TrabajadorColaborador[] | null)?.[0];
    if (trabajador) {
      const historico = await supabase.rpc("consultas_colaborador", { p_alcance: alcance.id, p_trabajador: trabajador.id });
      consultas = (historico.data ?? []) as ConsultaColaborador[];
    }
  }
  const borrador = consultas.find((c) => c.estado === "borrador");
  const opcionesBorrador = borrador ? (await supabase.rpc("opciones_borrador_colaborador", { p_consulta: borrador.id })).data as BorradorDocumentos | undefined : undefined;

  return (
    <main className="mx-auto min-h-dvh max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{alcance?.rol === "medico" ? "Atención médica" : alcance ? "Solicitudes de Seguridad Laboral" : "Acceso de colaboración"}</h1>
          {alcance && <p className="text-sm text-muted-foreground">{alcance.empresa} · {alcance.proyecto ?? alcance.sede ?? "Sede principal"}</p>}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {modulos.includes("documentos") && <Link className="rounded-lg border px-3 py-2 text-sm" href="/colaboracion/perfil">Perfil profesional</Link>}
          <form action={salir}><button className="rounded-lg border px-3 py-2 text-sm">Cerrar sesión</button></form>
        </div>
      </header>
      {!alcance && <p className="rounded-lg border p-4">Esta cuenta no tiene un acceso activo de colaboración.</p>}
      {alcances.length > 1 && (
        <nav aria-label="Asignaciones" className="flex flex-wrap gap-2">
          {alcances.map((a) => <Link key={a.id} className="rounded-lg border px-3 py-2 text-sm aria-[current=page]:bg-muted" aria-current={a.id === alcance.id ? "page" : undefined} href={`/colaboracion?alcance=${a.id}`}>{a.empresa} · {a.contrato ?? a.sede ?? "Sede principal"}</Link>)}
        </nav>
      )}
      {params.resultado && mensajes[params.resultado] && <p role="status" className="rounded-lg border p-3 text-sm">{mensajes[params.resultado]}</p>}
      {externas.length > 0 && (
        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Evaluaciones externas del contrato</h2>
          <ul className="divide-y">
            {externas.map((f) => <li key={f.adjunto} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{f.trabajador}</strong><span className="block text-sm text-muted-foreground">{f.fecha} · {f.profesional}</span></span>
              <a className="text-sm font-medium text-primary underline" href={`/colaboracion/historico/${f.adjunto}`} aria-label={`Descargar PDF: ${f.documento}`}>Descargar PDF original</a>
            </li>)}
          </ul>
        </section>
      )}
      {alcance?.rol === "seguridad" && (
        <>
        <form action={solicitarDesdeSeguridad} className="space-y-4 rounded-xl border bg-card p-4">
          <input type="hidden" name="alcance" value={alcance.id} />
          <label className="block space-y-1"><span>Tipo de solicitud</span><select name="tipo" className={campo}>{TIPOS_SOLICITUD_SEGURIDAD.map((tipo) => <option key={tipo}>{tipo}</option>)}</select></label>
          <label className="block space-y-1"><span>Detalle de la solicitud</span><textarea className={campo} name="detalle" minLength={3} maxLength={1600} required rows={5} aria-describedby="detalle-seguridad" /></label>
          <p id="detalle-seguridad" className="text-sm text-muted-foreground">Indica a quién o a qué período se refiere. Evita incluir diagnósticos o resultados clínicos.</p>
          <button className={boton}>Enviar solicitud</button>
        </form>
        <section className="space-y-2">
          <h2 className="font-semibold">Mis solicitudes</h2>
          {solicitudes.map((s) => <div key={s.id} className="flex flex-wrap justify-between gap-2 rounded-lg border px-3 py-2">
            <span>{s.tipo} · {s.estado.replace("_", " ")}</span>
            {s.archivo && <a className="font-medium text-primary underline" href={`/colaboracion/constancia/${s.id}`}>Descargar PDF</a>}
          </div>)}
        </section>
        </>
      )}
      {alcance?.rol === "medico" && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <section className="space-y-3">
            <h2 className="font-semibold">Trabajadores asignados</h2>
            <form className="flex gap-2">
              <input type="hidden" name="alcance" value={alcance.id} />
              <input className={campo} type="search" aria-label="Nombre o cédula" name="buscar" defaultValue={buscar} maxLength={100} placeholder="Nombre o cédula" />
              <button className={boton}>Buscar</button>
            </form>
            <ul className="divide-y rounded-lg border">
              {trabajadores.map((t) => <li key={t.id}><Link className="block px-3 py-2 hover:bg-muted" aria-current={t.id === trabajador?.id ? "page" : undefined} href={`/colaboracion?${new URLSearchParams({ alcance: alcance.id, trabajador: t.id, buscar })}`}><span className="block">{t.nombre}</span><small>{t.cedula}</small></Link></li>)}
              {!trabajadores.length && <li className="p-3 text-sm">No hay trabajadores para esta búsqueda.</li>}
            </ul>
          </section>
          {trabajador && (
            <section className="space-y-4">
              <h2 className="font-semibold">{trabajador.nombre}</h2>
              <form key={borrador?.id ?? trabajador.id} action={guardarConsultaRemota} className="space-y-4 rounded-xl border bg-card p-4">
                <input type="hidden" name="alcance" value={alcance.id} />
                <input type="hidden" name="trabajador" value={trabajador.id} />
                <input type="hidden" name="consulta" value={borrador?.id ?? ""} />
                <CamposDocumentos motivos={motivos} modulos={modulos} borrador={opcionesBorrador}>
                {([
                  ["motivo", "Motivo", borrador?.motivo_texto],
                  ["evaluacion", "Evaluación", borrador?.enfermedad_actual],
                  ["conclusiones", "Conclusiones", borrador?.conclusiones],
                  ["indicaciones", "Indicaciones al trabajador", borrador?.indicaciones],
                ] as const).map(([name, label, content]) => (
                  <label key={name} className="block space-y-1"><span>{label}</span><textarea className={campo} name={name} defaultValue={content ?? ""} rows={name === "motivo" ? 2 : 3} maxLength={6000} required={name === "motivo"} /></label>
                ))}
                </CamposDocumentos>
                <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 rounded-lg border bg-card p-2 shadow-sm">
                  <button className={boton} name="operacion" value="guardar">Guardar borrador</button>
                  <button className="rounded-lg border px-4 py-2.5 text-sm font-semibold" name="operacion" value="cerrar">Cerrar consulta</button>
                </div>
              </form>
              {consultas.filter((c) => c.estado !== "borrador").map((c) => (
                <details key={c.id} className="space-y-2 rounded-lg border p-3">
                  <summary>{c.fecha} · {c.motivo_texto} · {c.estado}</summary>
                  <p className="whitespace-pre-wrap">{c.indicaciones}</p>
                  {modulos.includes("documentos") && (c.estado === "firmada"
                    ? <Link className="text-sm font-medium text-primary underline" prefetch={false} href={`/imprimir/colaborador/${c.id}`}>Abrir documentos</Link>
                    : <form action={firmarConsultaRemota}>
                        <input type="hidden" name="consulta" value={c.id} />
                        <input type="hidden" name="alcance" value={alcance.id} />
                        <input type="hidden" name="trabajador" value={trabajador.id} />
                        <button className={boton}>Firmar y emitir documentos</button>
                      </form>)}
                </details>
              ))}
            </section>
          )}
        </div>
      )}
    </main>
  );
}

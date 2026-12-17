"use client";

import { useState } from "react";
import { Building2, Check, ChevronDown, FileHeart, Plus, Search, UserRound, ShieldCheck, TriangleAlert } from "lucide-react";
import { BOTONES_BIENESTAR } from "@/lib/bienestar";
import { PREVENCION, type ClavePrevencion } from "@/lib/prevencion-salud";
import { REFERENCIAS } from "@/lib/fuentes-prevencion";
import {
  MAX_FICHAS, alternarTema, bloquePrevencion, buscarOtrosPerfiles, cambiarFrases, campoDe, estaIncluida,
  fueraDeSeleccion, prevencionParaConsulta, type BloquePreventivo, type FrasePreventiva, type SeleccionPreventiva, type RevisionPreventiva,
} from "@/lib/recomendaciones-diagnostico";
import { cn } from "@/lib/utils";

type Props = Parameters<typeof prevencionParaConsulta>[0] & {
  seleccion: SeleccionPreventiva;
  cambiar: (s: SeleccionPreventiva) => void;
  ocupado: boolean;
};

const nombres = new Map(BOTONES_BIENESTAR.map(t => [t.clave, t.boton]));
const rotulos = { actividades: "En sus actividades", control: "En el control", familia: "En familia", empresa: "Empresa", trabajador: "Trabajador", puesto: "En el trabajo", casa: "Fuera del trabajo", alarma: "Cuándo pedir ayuda" };
const boton = "min-h-9 max-w-full rounded-lg border px-3 py-1.5 text-left text-xs font-semibold transition disabled:opacity-60";
const check = "mt-0.5 size-4 shrink-0 accent-[var(--primary)]";

function Grupo({ bloque, seleccion, cambiar, ocupado }: Pick<Props, "seleccion" | "cambiar" | "ocupado"> & { bloque: BloquePreventivo }) {
  const incluir = (f: FrasePreventiva) => cambiar(cambiarFrases(seleccion, [f], !estaIncluida(seleccion, f)));
  const laborales = bloque.frases.filter(f => campoDe(f) === "empresa");
  const particulares = bloque.frases.filter(f => campoDe(f) === "trabajador");
  const enRevision = !!bloque.destinatario;
  const paraAgregar = enRevision ? particulares : bloque.frases;
  const completa = paraAgregar.every(f => estaIncluida(seleccion, f));
  const maximo = seleccion.temas.length >= MAX_FICHAS;
  const agregar = (
    <button type="button" disabled={ocupado || completa} className={cn(boton, "inline-flex items-center gap-1 border-primary/30 bg-primary text-primary-foreground")}
      onClick={() => cambiar(cambiarFrases(seleccion, paraAgregar, true))}>
      {completa ? <Check className="size-4" /> : <Plus className="size-4" />}{completa ? "Textos incluidos" : enRevision ? "Añadir cuidados personales" : "Añadir los textos de este grupo"}
    </button>
  );
  const columna = (frases: FrasePreventiva[], empresa: boolean) => frases.length > 0 && (
    <div data-destino={empresa ? "empresa" : "personal"} className={cn("min-w-0 space-y-2 rounded-xl border p-3", empresa && enRevision ? "bg-muted/30" : "bg-card")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
          {empresa ? <Building2 className="size-4 text-primary" /> : <UserRound className="size-4 text-primary" />}
          {empresa ? "Empresa" : bloque.destinatario ?? "Trabajador"}
          {empresa && <span className="text-xs font-normal text-muted-foreground">{enRevision ? "Selección aparte · solo medidas funcionales" : "Solo medidas funcionales"}</span>}
        </h4>
        {enRevision && !empresa && agregar}
      </div>
      {frases.map(f => (
        <label key={f.texto} className={cn("flex cursor-pointer items-start gap-2 rounded-lg p-2 text-[13px] leading-snug",
          estaIncluida(seleccion, f) ? "bg-primary/10" : "bg-muted/40 hover:bg-muted")}>
          <input type="checkbox" className={check} checked={estaIncluida(seleccion, f)} disabled={ocupado}
            onChange={() => incluir(f)} />
          <span>{!empresa && <strong className={cn("mb-0.5 block text-xs", f.destino === "alarma" && "text-alerta-texto")}>{enRevision && f.destino === "casa" ? "En casa" : enRevision && f.destino === "trabajador" ? "Según la evaluación" : rotulos[f.destino]}</strong>}{f.texto}</span>
        </label>
      ))}
    </div>
  );

  const material = (
    <div className={cn("min-w-0 space-y-2.5", enRevision && "rounded-xl border p-3")}>
      {bloque.fichas.length > 0 && <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold"><FileHeart className="size-4 text-primary" /> {enRevision ? "Bienestar · hoja personal" : "Bienestar · hoja aparte"}</span>
        {bloque.fichas.map(k => {
          const incluida = seleccion.temas.includes(k);
          return <button key={k} type="button" aria-pressed={incluida} disabled={ocupado || (!incluida && maximo)}
            className={cn(boton, "inline-flex items-center gap-1", incluida ? "border-primary bg-primary/10 text-primary" : "bg-card hover:border-primary/60")}
            onClick={() => cambiar({ ...seleccion, temas: alternarTema(seleccion.temas, k) })}>
            {incluida ? <Check className="size-4 shrink-0" /> : <Plus className="size-4 shrink-0" />}{nombres.get(k)}
          </button>;
        })}
        {maximo && <p className="text-xs text-muted-foreground">Ya seleccionaste {MAX_FICHAS} fichas. Retira una para añadir otra.</p>}
      </div>}
      <details>
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Fuentes y alcance</summary>
        <div className="mt-1 space-y-1 text-xs text-muted-foreground">
          {bloque.fuentes.map(k => {
            const f = REFERENCIAS[k];
            return <p key={k}><a href={f.url} className="font-medium text-primary underline" target="_blank" rel="noreferrer">{f.entidad} · {f.titulo}</a> — {f.aporte}</p>;
          })}
        </div>
      </details>
    </div>
  );
  if (enRevision) return (
    <div data-prevencion={bloque.clave} className="grid min-w-0 grid-cols-1 items-start gap-2 lg:grid-cols-[3fr_2fr]">
      {columna(particulares, false)}
      <div className="min-w-0 space-y-2">{columna(laborales, true)}{material}</div>
    </div>
  );
  return (
    <div data-prevencion={bloque.clave} className="min-w-0 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{bloque.nombre}</h3>
        {agregar}
      </div>
      <div className={cn("grid min-w-0 grid-cols-1 items-start gap-2", laborales.length > 0 && "lg:grid-cols-2")}>
        {columna(laborales, true)}{columna(particulares, false)}
      </div>
      {material}
    </div>
  );
}

function Revisar({ caso, evaluacion, ...estado }: Pick<Props, "seleccion" | "cambiar" | "ocupado"> & {
  caso: RevisionPreventiva;
  evaluacion?: BloquePreventivo;
}) {
  const [abierto, mostrar] = useState(false);
  const [porMotivo, verMotivo] = useState(false);
  const { nombre, nota, codigo, fuentes, bloqueo, bloque } = caso;
  const familia = bloque?.destinatario === "Familia o representante";
  const codigoCie = codigo.replace(/^(.{3})(.)$/, "$1.$2");
  return (
    <article data-revision={codigo} className="min-w-0 space-y-2 rounded-xl border border-aviso/40 bg-card p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="rounded-md bg-muted px-2 py-1">{codigoCie}</span>
        {bloque ? "Revisión clínica previa" : "Solo para revisión médica"}
      </div>
      <h3 className="text-sm font-bold">{nombre}</h3>
      <p className="text-sm leading-snug">{nota}</p>
      {bloqueo && <p className="text-sm font-medium text-alerta-texto">{bloqueo}</p>}
      {!abierto && <div className="flex flex-wrap gap-x-3 gap-y-1">
        {fuentes.map(k => <a key={k} href={REFERENCIAS[k].url} target="_blank" rel="noreferrer"
          className="text-xs text-primary underline">{REFERENCIAS[k].entidad} · {REFERENCIAS[k].titulo}</a>)}
      </div>}
      {bloque && <>
        <button type="button" aria-expanded={abierto} disabled={estado.ocupado}
          className={cn(boton, "inline-flex items-center gap-1 border-primary/40 bg-primary/10 text-primary")}
          onClick={() => { mostrar(!abierto); verMotivo(false); }}>
          {abierto ? "Ocultar opciones" : familia
            ? "Verifiqué la edad y el representante · ver cuidados"
            : "Revisé el caso · ver recomendaciones"}
          <ChevronDown className={cn("size-4 shrink-0", abierto && "rotate-180")} />
        </button>
        {abierto && <div className="space-y-3 border-t pt-2">
          {evaluacion && <div role="group" aria-label="Orientación por diagnóstico o evaluación" className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!porMotivo} onClick={() => verMotivo(false)}
              className={cn(boton, !porMotivo && "border-primary bg-primary/10 text-primary")}>Cuidados personales</button>
            <button type="button" aria-pressed={porMotivo} onClick={() => verMotivo(true)}
              className={cn(boton, porMotivo && "border-primary bg-primary/10 text-primary")}>Evaluación · {evaluacion.nombre}</button>
          </div>}
          <Grupo bloque={porMotivo && evaluacion ? evaluacion : bloque} {...estado} />
        </div>}
      </>}
    </article>
  );
}

export function PrevencionSugerida(props: Props) {
  const { seleccion, cambiar, ocupado } = props;
  const { bloques, revisiones, evaluacionEnRevision, inmediata, lecturas, avisos, prioridadClinica, soloPrioridad, conDiagnostico } = prevencionParaConsulta(props);
  const laboral = props.laboral && (props.edad == null || props.edad >= 18);
  const [actual, elegir] = useState<string>("");
  const [otras, ampliar] = useState(false);
  const [busqueda, buscar] = useState("");
  const [extra, elegirExtra] = useState<ClavePrevencion | null>(null);
  const enRevision = revisiones.flatMap(r => r.bloque ?? []);
  if (evaluacionEnRevision) enRevision.push(evaluacionEnRevision);
  const pendientes = fueraDeSeleccion(seleccion, [...bloques, ...enRevision], laboral);
  const contexto = [props.edad, laboral, props.motivo?.codigo, props.motivo?.nombre,
    ...revisiones.map(r => r.codigo), ...bloques.map(b => b.clave)].join("|");
  const adicionales = pendientes.frases.length + pendientes.fichas.length;
  if (!conDiagnostico && !adicionales) return null;
  const ofertas = otras && !soloPrioridad ? buscarOtrosPerfiles(busqueda, bloques) : [];
  const elegido = extra && ofertas.includes(extra) ? bloquePrevencion(extra, laboral) : undefined;
  const visible = bloques.find(b => b.clave === actual) ?? bloques[0];
  const estado = { seleccion, cambiar, ocupado };
  return (
    <section aria-label="Prevención sugerida" className={cn("min-w-0 space-y-3 rounded-xl border p-3 sm:p-4",
      prioridadClinica || inmediata ? "border-alerta/50 bg-alerta/5" : "border-primary/30 bg-primary/5")}>
      <div className="flex items-start gap-2">
        {prioridadClinica || inmediata ? <TriangleAlert className="size-5 shrink-0 text-alerta-texto" /> : <ShieldCheck className="size-5 shrink-0 text-primary" />}
        <div className="min-w-0">
          <h2 className="text-sm font-bold" aria-live="polite">{prioridadClinica ? "Atención urgente · revisar ahora" : inmediata ? "Valorar antes de continuar" : "Recomendaciones por diagnóstico y evaluación"}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{revisiones.length
            ? "Esta revisión es para uso médico. Agrega los cuidados y las medidas de empresa por separado. Nada se envía al elegir."
            : "Marca lo que quieras incluir en Conclusiones. Las fichas se revisan en Bienestar para el trabajador. Nada se envía al elegir."}</p>
        </div>
      </div>
      {!!avisos.length && <div role={prioridadClinica ? "alert" : "status"} className="space-y-1 rounded-lg border border-aviso/40 bg-card p-2.5 text-sm">
        {avisos.map(a => <p key={a}>{a}</p>)}
        {lecturas.filter(k => !revisiones.some(r => r.fuentes.includes(k))).map(k => <a key={k} className="block text-xs text-primary underline" href={REFERENCIAS[k].url}
          rel="noreferrer" target="_blank">{REFERENCIAS[k].entidad} · {REFERENCIAS[k].titulo}</a>)}
      </div>}
      {revisiones.map((r, i) => <Revisar key={contexto + ":" + r.codigo + ":" + !!r.bloque}
        caso={r} evaluacion={i === 0 ? evaluacionEnRevision : undefined} {...estado} />)}
      {adicionales > 0 && <details key={String(soloPrioridad)} open={soloPrioridad} className="rounded-lg border border-aviso/50 bg-card p-2.5 text-xs">
        <summary className="cursor-pointer font-semibold">Revisar {adicionales} {adicionales === 1 ? "elección adicional" : "elecciones adicionales"} fuera de la sugerencia actual</summary>
        <p className="mt-2">Se conservaron tus elecciones. Verifica si aún corresponden y desmarca las que quieras retirar. Revisa también el texto que editaste.</p>
        {pendientes.frases.map(f => <label key={f.texto} className="mt-2 flex cursor-pointer items-start gap-2">
          <input type="checkbox" className={check} checked disabled={ocupado} onChange={() => cambiar(cambiarFrases(seleccion, [f], false))} />
          <span><b>{rotulos[f.destino]}</b> · {f.texto}</span>
        </label>)}
        {pendientes.fichas.map(k => <label key={k} className="mt-2 flex cursor-pointer items-start gap-2">
          <input type="checkbox" className={check} checked disabled={ocupado} onChange={() => cambiar({ ...seleccion, temas: alternarTema(seleccion.temas, k) })} />
          Bienestar · {nombres.get(k)}
        </label>)}
      </details>}
      {bloques.length > 1 && <div role="group" aria-label="Grupos sugeridos" className="flex flex-wrap gap-1.5">
        {bloques.map(b => <button key={b.clave} type="button" aria-pressed={visible === b}
          className={cn(boton, visible === b ? "border-primary bg-primary/10 text-primary" : "bg-card hover:border-primary/60")}
          onClick={() => elegir(b.clave)}>{b.clave === "evaluacion" ? "Evaluación · " : ""}{b.nombre}</button>)}
      </div>}
      {visible && <Grupo key={visible.clave} bloque={visible} {...estado} />}
      {!soloPrioridad && <div className="space-y-2 border-t pt-2">
        <button type="button" aria-expanded={otras} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary"
          onClick={() => ampliar(!otras)}>Ver otras recomendaciones <ChevronDown className={cn("size-4", otras && "rotate-180")} /></button>
        {otras && <>
          <label className="flex items-center gap-2 rounded-lg border bg-card px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input className="h-10 min-w-0 flex-1 bg-transparent text-sm" type="search" value={busqueda}
              aria-label="Buscar otros cuidados" placeholder="Buscar por tema, por ejemplo presión o piel" onChange={e => { buscar(e.target.value); elegirExtra(null); }} />
          </label>
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto p-1">
            {ofertas.map(k => <button key={k} type="button" aria-pressed={k === extra}
              className={cn(boton, k === extra ? "border-primary bg-primary/10 text-primary" : "bg-card hover:border-primary/60")}
              onClick={() => elegirExtra(k)}>{PREVENCION[k].nombre}</button>)}
            {!ofertas.length && <p className="text-xs">Sin temas adicionales para esa búsqueda. También puedes usar el catálogo de Conclusiones.</p>}
          </div>
          {elegido && <Grupo key={elegido.clave} bloque={elegido} {...estado} />}
        </>}
      </div>}
    </section>
  );
}

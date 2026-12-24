"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, Eye, KeyRound, Link2, Loader2, MessageCircle, RefreshCw, Smartphone, Sparkles, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ahora } from "@/lib/fecha";
import { cn } from "@/lib/utils";
import { temasBienestar } from "@/lib/bienestar";
import { areasAlimentacion, dietaDe } from "@/lib/dietas";
import { SelectorBienestar } from "./selector-bienestar";
import { confirmar } from "@/components/app/confirmar";
import {
  claveOpciones,
  DIAS_ENLACE_TRABAJADOR,
  DOCS_TRABAJADOR,
  GRUPOS_DOCUMENTOS,
  MAX_FRASE,
  mensajeTrabajador,
  mostrarTelefono,
  telefonoTrabajador,
  textoFrase,
  type DocTrabajador,
  type TipoSeleccion,
} from "@/lib/whatsapp-trabajador";
import { anularEnvioTrabajador, consultasWhatsAppTrabajador, datosWhatsAppTrabajador, enviarAlTrabajador, type ConsultaParaEnvio, type DatosWhatsAppTrabajador, type ResultadoWhatsAppTrabajador } from "./trabajador-acciones";

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-VE", { day: "2-digit", month: "2-digit", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "America/Caracas" }).format(new Date(iso));
const TODOS = Object.keys(DOCS_TRABAJADOR) as DocTrabajador[];
const fechaConsulta = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const leer = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const guardarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: sale con lo predeterminado */ } };

// «WhatsApp al trabajador» en la barra de un documento personal: el médico marca qué documentos de la consulta puede
// descargar el trabajador y le llega UN enlace de 7 días con esos documentos. Cada hoja sale como la dejó en pantalla.
export function EnviarTrabajador({ consultaId: fija, tipo, servicio, version, consultas, consultarHistorial, onPreparar }: {
  consultaId?: string; tipo?: DocTrabajador; servicio: string; version?: number; consultas?: ConsultaParaEnvio[]; consultarHistorial?: string; onPreparar?: () => void;
}) {
  const [elegida, elegir] = useState(consultas?.[0]?.id ?? "");
  const [historial, setHistorial] = useState<ConsultaParaEnvio[] | null>(null);
  const [errorHistorial, setErrorHistorial] = useState(false);
  const consultaId = fija ?? elegida;
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<DatosWhatsAppTrabajador | null>(null);
  const [marcados, setMarcados] = useState<Set<DocTrabajador>>(() => new Set(tipo ? [tipo] : []));
  const [selecciones, setSelecciones] = useState<Partial<Record<TipoSeleccion, number[]>>>({});
  const [temas, setTemas] = useState<string[]>([]);
  const [dieta, setDieta] = useState("");
  const lectura = useRef(0);
  const [telefono, setTelefono] = useState("");
  const [confirmado, setConfirmado] = useState<string | null>(null);
  const [guardar, setGuardar] = useState(false);
  const [revisar, setRevisar] = useState(false); // el aviso del celular sale al salir del campo o al enviar, no mientras escribe
  const [mensaje, setMensaje] = useState("");
  const [editado, setEditado] = useState(false);
  const [frase, setFrase] = useState<string | null>(null); // null = aún no se eligió; "" = sin frase
  const [iFrase, setIFrase] = useState(0);
  const [vistas, setVistas] = useState<Set<string>>(new Set()); // hojas abiertas en pantalla (tienen opciones guardadas)
  const [resultado, setResultado] = useState<ResultadoWhatsAppTrabajador | null>(null);
  const [cargando, iniciarCarga] = useTransition();
  const [enviando, iniciar] = useTransition();

  // Esta hoja recuerda sus opciones (esquemas, temas, cambios) para cuando se envíe junto con otras
  useEffect(() => {
    if (!tipo || !consultaId) return;
    const guardarAhora = () => guardarLocal(claveOpciones(consultaId, tipo, version), window.location.search);
    guardarAhora();
    window.addEventListener("popstate", guardarAhora);
    const t = setInterval(guardarAhora, 2000); // las opciones cambian la URL con router.replace (sin popstate)
    return () => { window.removeEventListener("popstate", guardarAhora); clearInterval(t); };
  }, [consultaId, tipo, version]);

  const listo = datos && !("error" in datos) && datos.consultaId === consultaId ? datos : null;
  const lista = [...marcados].filter((d) => listo && !listo.noDisponibles[d] && (listo.firmada || !DOCS_TRABAJADOR[d].clinico) &&
    (d !== "bienestar" || temas.length > 0) &&
    ((d !== "referencia" && d !== "orden") || (selecciones[d]?.length ?? listo.opciones[d].length) > 0));
  const faltaRecomendacion = (marcados.has("bienestar") && !temas.length) || (marcados.has("dieta") && !dieta);
  useEffect(() => {
    if (listo && !editado) setMensaje(mensajeTrabajador(listo.nombre, servicio, TODOS.filter((d) => lista.includes(d))));
  }, [listo, editado, servicio, lista.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const recargar = (id: string, revision?: number | null) => {
    if (!id) return;
    const solicitud = ++lectura.current;
    iniciarCarga(async () => {
      const d = await datosWhatsAppTrabajador(id, revision).catch(() => ({ error: "No se pudieron cargar los documentos. Vuelve a intentarlo." }));
      if (solicitud !== lectura.current) return;
      setDatos(d);
      if ("error" in d) return;
      setVistas(new Set(TODOS.filter((t) => (t === tipo && (version === undefined ? !d.anterior : version === d.revision)) ||
        leer(claveOpciones(id, t, d.anterior ? d.revision : undefined)))));
      setTelefono(d.telefono ? mostrarTelefono(d.telefono) : "");
      setGuardar(false);
      setConfirmado(null);
      setRevisar(false);
      setIFrase(0);
      setFrase(d.frases[0] ? textoFrase(d.frases[0]) : "");
    });
  };
  const otraFrase = () => {
    if (!listo || !listo.frases.length) return;
    const i = (iFrase + 1) % listo.frases.length;
    setIFrase(i);
    setFrase(textoFrase(listo.frases[i]));
  };
  const abrir = (v: boolean) => {
    setAbierto(v);
    setDatos(null);
    setResultado(null);
    setConfirmado(null);
    setTelefono("");
    setGuardar(false);
    setMensaje("");
    setEditado(false);
    setIFrase(0);
    setFrase(null);
    if (v) {
      if (tipo === "bienestar") setTemas(temasBienestar(new URLSearchParams(window.location.search).get("tema") ?? undefined));
      if (tipo === "dieta") setDieta(dietaDe(new URLSearchParams(window.location.search).get("dieta") ?? undefined).clave);
      recargar(consultaId, listo ? listo.revision : version);
      if (consultarHistorial && !historial) {
        setErrorHistorial(false);
        consultasWhatsAppTrabajador(consultarHistorial).then(setHistorial, () => setErrorHistorial(true));
      }
    } else {
      lectura.current++;
    }
  };
  const cambiarDocumentos = (id: string, revision?: number | null) => {
    setDatos(null);
    setMarcados(new Set());
    setSelecciones({});
    setTemas([]);
    setDieta("");
    setResultado(null);
    setEditado(false);
    setMensaje("");
    setIFrase(0);
    setFrase(null);
    setConfirmado(null);
    recargar(id, revision);
  };
  const alternar = (d: DocTrabajador) => setMarcados((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; });

  const valido = telefonoTrabajador(telefono);
  const sinFirma = Boolean(listo && !listo.firmada);
  const distinto = Boolean(listo && valido && valido !== listo.telefono);
  const conCedula = lista.length > 0;

  const mandar = () => {
    setRevisar(true);
    if (!valido || confirmado !== valido || !lista.length || !listo || faltaRecomendacion || enviando || resultado?.ok) return;
    const solicitud = lectura.current;
    iniciar(async () => {
      const documentos = lista.map((d) => ({
        tipo: d,
        busqueda: d === tipo && (version === undefined ? !listo.anterior : version === listo.revision)
          ? window.location.search : leer(claveOpciones(consultaId, d, listo.anterior ? listo.revision : undefined)),
        seleccion: d === "orden" || d === "referencia" ? selecciones[d] : undefined,
        temas: d === "bienestar" ? temas : undefined,
        dieta: d === "dieta" ? dieta : undefined,
      }));
      const r = await enviarAlTrabajador({ consultaId, trabajadorId: listo.trabajadorId, revision: listo.revision, documentos,
        telefono, telefonoConfirmado: confirmado, guardarTelefono: guardar && distinto, mensaje, frase: frase ?? "" })
        .catch(() => ({ok: false as const, mensaje: "Se interrumpió la preparación. Revisa los enlaces de la consulta antes de volver a intentarlo."}));
      if (solicitud !== lectura.current) return;
      setResultado(r);
      if (r.ok) {
        // WhatsApp se abre con el siguiente toque directo. No iniciar ventanas
        // tras la espera del PDF, ni generar otro enlace si se necesita reabrir.
        setFrase(null);
        setIFrase(0);
      }
    });
  };

  const anular = async (paquete: string) => {
    const solicitud = lectura.current;
    const previo = listo?.envios.find(e => e.paquete === paquete);
    const actual = resultado?.ok && resultado.paquete === paquete ? resultado : null;
    if (!listo || (!previo && !actual)) return;
    const detalle = previo ? `del ${fechaCorta(previo.creado)} para ${mostrarTelefono(previo.telefono)}`
      : `que acabas de preparar para +${actual!.telefono}`;
    if (!(await confirmar({ titulo: "¿Anular el enlace?", texto: `Se anulará solo el enlace ${detalle} de ${listo.nombre}. Si lo enviaste por WhatsApp, dejará de abrir los documentos. Los demás enlaces conservarán su estado.`, accion: "Anular enlace", peligro: true }))) return;
    if (solicitud !== lectura.current) return;
    setResultado(null);
    setConfirmado(null);
    iniciar(async () => {
      const r = await anularEnvioTrabajador(paquete).catch(() => ({ ok: false, mensaje: "No se confirmó la anulación. Revisa el historial." }));
      if (solicitud !== lectura.current) return;
      if (!r.ok) setResultado({ ok: false, mensaje: r.mensaje ?? "No se pudo anular." });
      recargar(consultaId, listo?.revision);
    });
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir} hayCambios={resultado?.ok ? false : undefined}>
      <DialogTrigger asChild>
        <Button variant="outline" data-accion="whatsapp-trabajador" aria-label="Enviar documentos al paciente" title="Enviar documentos al paciente">
          <MessageCircle /> {tipo ? <span className="hidden sm:inline">Enviar documentos al paciente</span> : "Enviar documentos al paciente"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Enviar documentos al paciente</DialogTitle>
          <DialogDescription>
            {listo ? <>A {listo.nombre}. Consulta del {fechaConsulta(listo.fecha)}. Hay {DIAS_ENLACE_TRABAJADOR} días para el primer acceso y siete días desde entonces para volver a descargar. Si reabres la consulta, envía un enlace nuevo tras firmar.</> : "Elige los documentos que quieres compartir por WhatsApp."}
          </DialogDescription>
        </DialogHeader>
        {onPreparar && !resultado?.ok && <Button type="button" variant="outline" className="h-auto min-h-10 justify-start whitespace-normal text-left"
          disabled={enviando} onClick={() => { abrir(false); onPreparar(); }}>
          <Link2 /> Preparar una orden o recomendaciones nuevas, o pedir resultados
        </Button>}
        {!resultado?.ok && Boolean(consultas?.length) && (
          <label className="grid gap-1.5 text-sm font-medium">
            Consulta
            <select value={consultaId} disabled={enviando} className="min-h-11 w-full rounded-md border bg-background px-3"
              onChange={(e) => { elegir(e.target.value); cambiarDocumentos(e.target.value); }}>
              {(historial ?? consultas)?.map((c) => <option key={c.id} value={c.id}>{fechaConsulta(c.fecha)} · {c.hora} · {c.motivo} · {c.estado}</option>)}
            </select>
          </label>
        )}
        {errorHistorial && <p className="text-xs text-aviso-texto">No se pudo cargar el historial completo. Vuelve a abrir el envío para reintentar.</p>}
        {!consultaId ? (
          <p className="text-sm text-muted-foreground">Todavía no hay consultas registradas.</p>
        ) : !datos && cargando ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" /> Cargando…</p>
        ) : datos && "error" in datos ? (
          <p className="rounded-md bg-alerta/10 px-3 py-2 text-sm text-alerta-texto" role="alert">{datos.error}</p>
        ) : listo && resultado?.ok ? (
          <section className="grid gap-3 rounded-xl border bg-ok/5 p-4 text-sm" aria-label="Enlace preparado">
            <p className="flex items-center gap-2 font-semibold text-ok-texto" role="status"><CheckCircle2 className="size-4" /> Enlace listo para compartir</p>
            <p className="break-words font-medium">{listo.nombre} · +{resultado.telefono}</p>
            <p>{lista.map(d => DOCS_TRABAJADOR[d].corto).join(" · ")}</p>
            <p>Abre el chat, comprueba el número y pulsa <b>Enviar</b> en WhatsApp. Si el chat no se abre, puedes volver a usar este botón. Se conserva el mismo enlace.</p>
            {resultado.aviso && <p className="text-xs text-aviso-texto">{resultado.aviso}</p>}
            <Button size="lg" className="bg-[#1a7f45] text-white hover:bg-[#166b3a]" asChild>
              <a href={resultado.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> Abrir WhatsApp</a>
            </Button>
            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="outline" disabled={enviando} onClick={() => cambiarDocumentos(consultaId, listo.revision)}>Preparar otro envío</Button>
              <Button type="button" variant="ghost" disabled={enviando} onClick={() => anular(resultado.paquete)}>Anular este enlace</Button>
            </div>
          </section>
        ) : listo ? (
          <div className="grid gap-4">
            {listo.versiones.length > 0 && (listo.enCorreccion || listo.versiones.length > 1) && (
              <label className="grid gap-1.5 text-sm font-medium">
                Versión de la consulta
                <select value={listo.revision ?? ""} disabled={enviando} className="min-h-11 w-full rounded-md border bg-background px-3"
                  onChange={(e) => cambiarDocumentos(consultaId, e.target.value ? Number(e.target.value) : null)}>
                  {listo.enCorreccion && <option value="">Versión en curso</option>}
                  {listo.versiones.map((v) => <option key={v.revision} value={v.revision}>Versión {v.revision} firmada{v.anterior ? ` · historial · ${fechaCorta(v.firmadaEn)}` : " · vigente"}</option>)}
                </select>
              </label>
            )}
            {listo.anterior && <p className="rounded-md bg-aviso/10 px-3 py-2 text-sm text-aviso-texto">Se compartirán los documentos de la versión firmada {listo.revision} del historial.</p>}
            <div className="rounded-xl border bg-muted/30 p-3">
              <Label htmlFor="tel-trabajador" className="mb-1.5">Celular del trabajador</Label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input id="tel-trabajador" type="tel" inputMode="tel" autoComplete="off" value={telefono} disabled={enviando}
                  onChange={(e) => { setTelefono(e.target.value); setGuardar(false); setConfirmado(null); setRevisar(false); setResultado(null); }}
                  onBlur={() => setRevisar(true)} placeholder="0414 123 4567" aria-invalid={revisar && !valido} aria-describedby="ayuda-celular"
                  className={cn("h-11 w-full rounded-md border bg-background pr-3 pl-9 text-base", revisar && !valido && "border-alerta")} />
              </div>
              <p id="ayuda-celular" className="mt-1 text-xs text-muted-foreground">Escribe o pega un número con WhatsApp, aunque no esté en tus contactos. Puedes usarlo solo para este envío.</p>
              {revisar && !valido && <p role="alert" className="mt-1 text-xs text-alerta-texto">Introduce un único celular, por ejemplo 0414 123 4567. Para otro país, incluye su código con +.</p>}
              {distinto && (
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={guardar} disabled={enviando} onChange={(e) => setGuardar(e.target.checked)} />
                  {listo.telefono ? `Cambiar también el celular en la ficha (actual ${mostrarTelefono(listo.telefono)})` : "Guardar también este celular en la ficha"}
                </label>
              )}
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Documentos que puede descargar</legend>
              <div className="grid gap-3">
                {GRUPOS_DOCUMENTOS.map((grupo) => {
                  const visibles = grupo.documentos.filter((d) => !listo.noDisponibles[d] || d === tipo);
                  if (!visibles.length) return null;
                  return <div key={grupo.titulo} className="grid gap-1.5">
                    <p className="text-sm font-medium">{grupo.titulo}</p>
                    {visibles.map((d) => {
                  const motivo = listo.noDisponibles[d];
                  const bloqueado = Boolean(motivo) || (DOCS_TRABAJADOR[d].clinico && !listo.firmada);
                  const activo = marcados.has(d) && !motivo;
                  const desglosable = d === "referencia" || d === "orden" ? d : null;
                  const opciones = desglosable ? listo.opciones[desglosable] : [];
                  const elegidos = desglosable ? (selecciones[desglosable] ?? opciones.map((o) => o.indice)) : [];
                  return (
                    <div key={d} className="grid gap-1">
                    <label className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", bloqueado ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-muted/50", activo && !bloqueado && "border-primary bg-primary/5")}>
                      <input type="checkbox" className="size-4 accent-primary" checked={activo && !bloqueado} disabled={bloqueado || enviando} onChange={() => alternar(d)} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words">{DOCS_TRABAJADOR[d].corto}{opciones.length > 0 && ` (${opciones.length})`}</span>
                        {motivo || (DOCS_TRABAJADOR[d].clinico && !listo.firmada) ? (
                          <span className="block text-xs text-muted-foreground">{motivo ?? "firma la consulta"}</span>
                        ) : activo && !DOCS_TRABAJADOR[d].clinico && !vistas.has(d) ? (
                          <span className="block text-xs text-muted-foreground">sale con lo predeterminado</span>
                        ) : null}
                      </span>
                      {!bloqueado && <KeyRound className="size-3.5 shrink-0 text-muted-foreground" aria-label="pide cédula" />}
                    </label>
                    {activo && !bloqueado && d === "bienestar" && <SelectorBienestar temas={temas} cambiar={setTemas} desactivado={enviando} />}
                    {activo && !bloqueado && d === "dieta" && (
                      <label className="grid gap-1 rounded-lg border p-2 text-sm">
                        Plan de alimentación
                        <select className="min-h-11 w-full rounded-md border bg-background px-2" value={dieta} disabled={enviando}
                          onChange={(e) => setDieta(e.target.value)}>
                          <option value="">Elige un plan</option>
                          {areasAlimentacion().map(({ titulo, dietas }) => <optgroup key={titulo} label={titulo}>
                            {dietas.map((plan) => <option key={plan.clave} value={plan.clave}>{plan.boton}</option>)}
                          </optgroup>)}
                        </select>
                      </label>
                    )}
                    {activo && !bloqueado && desglosable && (
                      <fieldset className="ml-5 rounded-lg border px-3 py-2 text-sm" disabled={enviando}>
                        <legend className="px-1 text-xs text-muted-foreground">{d === "referencia" ? "Referencias" : "Exámenes"} · {elegidos.length} de {opciones.length}</legend>
                        {opciones.length > 1 && <div className="mb-1 flex gap-3 text-xs">
                          <button type="button" className="text-primary hover:underline" onClick={() => setSelecciones((s) => ({ ...s, [desglosable]: opciones.map((o) => o.indice) }))}>Seleccionar {d === "referencia" ? "todas" : "todos"}</button>
                          <button type="button" className="text-primary hover:underline" onClick={() => setSelecciones((s) => ({ ...s, [desglosable]: [] }))}>Quitar selección</button>
                        </div>}
                        {opciones.map((o) => <label key={o.indice} className="flex cursor-pointer items-start gap-2 py-1">
                          <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={elegidos.includes(o.indice)}
                            onChange={() => setSelecciones((s) => ({ ...s, [desglosable]: elegidos.includes(o.indice) ? elegidos.filter((i) => i !== o.indice) : [...elegidos, o.indice] }))} />
                          <span className="min-w-0 break-words">{o.nombre}{o.detalle && <span className="block text-xs text-muted-foreground">{o.detalle}</span>}</span>
                        </label>)}
                      </fieldset>
                    )}
                    </div>
                  );
                    })}
                  </div>;
                })}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                <KeyRound className="inline size-3" /> Todos los documentos piden los 4 últimos dígitos de su cédula para abrirse. Cada hoja sale como la dejaste en pantalla.
              </p>
            </fieldset>
            {sinFirma && <p className="rounded-md bg-aviso/10 px-3 py-2 text-sm text-aviso-texto" role="status">Consulta sin firmar: por ahora solo salen tensión, dieta y bienestar. Fírmala para enviar los documentos médicos.</p>}
            <div>
              <Label htmlFor="msg-trabajador" className="mb-1.5">Mensaje</Label>
              <Textarea id="msg-trabajador" rows={4} maxLength={600} value={mensaje} onChange={(e) => { setMensaje(e.target.value); setEditado(true); }} />
              <p className="mt-1 text-xs text-muted-foreground">El enlace se agrega al final.{editado && <> <button type="button" className="text-primary hover:underline" onClick={() => setEditado(false)}>Volver al mensaje sugerido</button></>}</p>
            </div>
            {(listo.frases.length > 0 || frase) && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label htmlFor="frase-trabajador" className="flex items-center gap-1.5"><Sparkles className="size-4 text-primary" /> Frase del mensaje</Label>
                  <div className="flex items-center gap-1">
                    {listo.frases.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" className="h-8 px-2" onClick={otraFrase}><RefreshCw /> Otra frase</Button>
                    )}
                    {frase && (
                      <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" onClick={() => setFrase("")}><X /> Sin frase</Button>
                    )}
                  </div>
                </div>
                <Textarea id="frase-trabajador" rows={2} maxLength={MAX_FRASE} value={frase ?? ""} onChange={(e) => setFrase(e.target.value)} placeholder="Sin frase" />
                <p className="mt-1 text-xs text-muted-foreground">Va después del enlace. Cámbiala, edítala o quítala; cada envío trae otra distinta.</p>
              </div>
            )}
            {valido && <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" disabled={enviando} checked={confirmado === valido} onChange={e => setConfirmado(e.target.checked ? valido : null)} />
              <span>Confirmo que <b>+{valido}</b> corresponde a <b>{listo.nombre}</b>.</span>
            </label>}
            <Button size="lg" className="bg-[#1a7f45] text-white hover:bg-[#166b3a]" disabled={enviando || !lista.length || faltaRecomendacion || !valido || confirmado !== valido} onClick={mandar}>
              {enviando ? <Loader2 className="animate-spin" /> : <MessageCircle />}{" "}
              {enviando ? "Preparando los PDF…" : !valido ? "Escribe el celular del trabajador" : faltaRecomendacion ? "Completa las recomendaciones" : !lista.length ? "Marca al menos un documento" : confirmado !== valido ? "Confirma el celular" : `Preparar enlace · ${lista.length} documento${lista.length === 1 ? "" : "s"}`}
            </Button>
            {conCedula && !enviando && <p className="-mt-2 text-center text-xs text-muted-foreground">Al abrirlos le pedirá los 4 últimos dígitos de su cédula.</p>}
            {resultado && !resultado.ok && <p className="flex gap-1.5 rounded-md bg-alerta/10 p-3 text-sm text-alerta-texto" role="alert">
              <XCircle className="mt-0.5 size-4 shrink-0" /> {resultado.mensaje}
            </p>}
            {listo.envios.length > 0 && (
              <div>
                <p className="mb-1.5 text-sm font-medium">Enlaces preparados para esta consulta</p>
                <ul className="divide-y rounded-md border text-sm">
                  {listo.envios.map((e) => {
                    const anulado = e.docs.every((x) => x.anulado);
                    const vencido = new Date(e.vence).getTime() < ahora();
                    const abiertos = e.docs.reduce((n, x) => n + x.aperturas, 0);
                    const fallos = e.docs.reduce((n, x) => n + x.fallos, 0);
                    return (
                      <li key={e.paquete} className="flex items-start gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <span className={cn("block", anulado && "text-muted-foreground line-through")}>
                            {e.docs.map((x) => DOCS_TRABAJADOR[x.documento]?.corto ?? x.documento).join(" · ")}
                            {e.docs.some((x) => x.conCambios) && <span className="text-xs text-muted-foreground"> · con cambios</span>}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {mostrarTelefono(e.telefono)} · {fechaCorta(e.creado)} ·{" "}
                            {anulado ? "anulado" : vencido ? "vencido" : fallos >= 5 ? "bloqueado" : <><strong>Vigente hasta {fechaCorta(e.vence)}</strong> · {abiertos ? <span className="inline-flex items-center gap-1 text-ok-texto"><Eye className="size-3" /> abierto {abiertos} {abiertos === 1 ? "vez" : "veces"}</span> : "sin abrir"}</>}
                            {fallos > 0 && <span className="text-aviso-texto"> · {fallos} cédula{fallos === 1 ? "" : "s"} errada{fallos === 1 ? "" : "s"}{fallos >= 5 ? " (bloqueado: reenvíalo)" : ""}</span>}
                          </span>
                          <ul className="mt-2 space-y-1 text-xs">
                            {e.docs.map(x => <li key={x.id}>
                              <span className="font-medium">{DOCS_TRABAJADOR[x.documento]?.corto ?? x.documento}</span>
                              <span className="block text-muted-foreground">
                                {x.recibidoEn ? `Recibido confirmado ${fechaCorta(x.recibidoEn)}` : "Acuse pendiente"}
                                {" · "}
                                {x.pdfEntregadoEn ? `PDF entregado ${fechaCorta(x.pdfEntregadoEn)}` : "Descarga pendiente"}
                              </span>
                            </li>)}
                          </ul>
                          {e.docs.some(x => x.recibidoEn || x.pdfEntregadoEn) && <a
                            className="mt-2 inline-block text-primary underline underline-offset-2"
                            href={`/imprimir/acuse/${e.paquete}`} target="_blank" rel="noopener">Ver constancia de entrega</a>}
                        </div>
                        {!anulado && !vencido && <Button size="sm" variant="ghost" disabled={enviando} onClick={() => anular(e.paquete)}>Anular</Button>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

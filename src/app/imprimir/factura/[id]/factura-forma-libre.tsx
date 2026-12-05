"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ListChecks, Loader2, Ruler, Split, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { type Cobro, limpiarNumeroFactura, totales } from "@/lib/facturacion-tipos";
import { dividirCobro, guardarNumeroFactura, guardarTasaCobro } from "@/app/(app)/facturacion/acciones";
import { leerTasaEscrita, tasaParaFecha } from "@/lib/tasa-bcv";
import { BarraImpresion } from "../../barra";
import { enEscritorio } from "@/lib/escritorio";

// Medidas del talonario de Cesar (20,6 × 14,6 cm apaisado, 04-nov-2026). El membrete preimpreso llega a ~3 cm y la
// leyenda legal empieza a los 13,5 cm: todo lo impreso cabe en la franja {FRANJA.arriba}–{FRANJA.abajo} mm desde el borde de arriba.
import { altoDisponible, franjaTalonario as FRANJA, medirTalonario, transferenciasTalonario, ajustarMargenTalonario, condicionesTransferencia, destacarCondicionBCV } from "@/lib/talonario";
// Letra mínima (Diseño, 12-nov): renglones y texto a 9 pt, notas y datos de pago a 8 pt. Nunca se achica la letra:
// si no cabe, primero se junta el interlineado y, si ni así, se avisa y no se imprime.
// Corrimiento por impresora (cada equipo arrastra la hoja distinto): se guarda en este equipo, no en la nube
const CLAVE = "zamorapp.factura-forma-libre.ajuste";
const PERFIL = "zamorapp.factura-forma-libre.perfil";
type Ajuste = { arriba: number; izquierda: number };

const num = (n: number) => n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cifraTasa = (n: number) => n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const fecha = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const fechaEnLetras = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-VE", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });

type Renglon = { cantidad: number; descripcion: string; detalle: string; precio: number; ids: string[] };

// relacion: enlace a la relación de pacientes de esta nota (null si no trae trabajadores). Tras imprimir la factura se
// ofrece imprimirla también (con «Ignorar»); además queda siempre un botón en la barra.
// segunda: la nota que salió al dividir esta factura (13-nov, Cesar): se imprime después, con el Nº siguiente.
export function FacturaFormaLibre({ cobro: c, direccion, telefono, sugerido, editable, datosPago = "", tasas = [], hoy, relacion = null, condiciones = "", segunda = null }: { cobro: Cobro; direccion: string; telefono: string; sugerido: string; editable: boolean; datosPago?: string; tasas?: { fecha: string; tasa: number }[]; hoy?: string; relacion?: string | null; condiciones?: string; segunda?: { id: string; numero: number } | null }) {
  const router = useRouter();
  const [numero, setNumero] = useState(c.numeroFacturaFiscal || sugerido);
  const [guardado, setGuardado] = useState(c.numeroFacturaFiscal);
  // Una factura que todavía no tiene número se emite hoy (con la tasa de hoy); una ya numerada conserva su fecha
  const emisionInicial = !c.numeroFacturaFiscal && hoy && hoy > c.fecha ? hoy : c.fecha;
  const [emision, setEmision] = useState(emisionInicial);
  // Tasa BCV de la fecha de emisión (la de ese día o la anterior más cercana); si no hay, la de la nota de cobro.
  // Se puede corregir a mano. Al imprimir se anota en la nota para que el registro diga lo mismo que el papel.
  // En una nota pagada la tasa queda fija: la anotada en la nota (la del pago); nunca se cambia desde aquí.
  const tasaFija = c.estado === "pagada" && !!c.tasaBcv;
  const tasaAuto = (d: string) => tasaParaFecha(tasas, d);
  const [tasaTxt, setTasaTxt] = useState(() => { const a = tasaFija ? c.tasaBcv : (tasaAuto(emisionInicial)?.tasa ?? c.tasaBcv); return a ? cifraTasa(a) : ""; });
  const cambiarEmision = (d: string) => {
    setEmision(d);
    const a = tasaAuto(d);
    if (a && !tasaFija) setTasaTxt(cifraTasa(a.tasa));
  };
  const [detallar, setDetallar] = useState(false);
  const [guia, setGuia] = useState(false);
  const [a4, setA4] = useState(true);
  const [ajuste, setAjuste] = useState<Ajuste>({ arriba: 0, izquierda: 0 });
  const [aviso, setAviso] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const [compacto, setCompacto] = useState(false);
  const [desborde, setDesborde] = useState(false);
  const [ofrecerRelacion, setOfrecerRelacion] = useState(false);
  const alto = altoDisponible(ajuste.arriba);
  const transferencias = useMemo(() => transferenciasTalonario(datosPago), [datosPago]);
  const condicionPago = destacarCondicionBCV(transferencias.bancos.length ? condicionesTransferencia(condiciones) : condiciones);
  const contenido = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setA4(localStorage.getItem(PERFIL) !== "normal");
      const a = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as Ajuste | null;
      if (a && Number.isFinite(a.arriba) && Number.isFinite(a.izquierda)) setAjuste({arriba: ajustarMargenTalonario("arriba", a.arriba), izquierda: ajustarMargenTalonario("izquierda", a.izquierda)});
    } catch {}
  }, []);
  const mover = (k: keyof Ajuste, v: number) => {
    const a = { ...ajuste, [k]: ajustarMargenTalonario(k, v) };
    setAjuste(a);
    try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch {}
  };

  // En bolívares y en dólares si hay tasa BCV (la factura en Venezuela va en bolívares); si no, solo en dólares
  const tasaLeida = leerTasaEscrita(tasaTxt);
  const tasa = Number.isFinite(tasaLeida) && tasaLeida > 0 ? tasaLeida : null;
  const auto = tasaAuto(emision);
  const origenTasa = !tasa ? "" : auto && auto.tasa === tasa ? `BCV, fecha valor ${fecha(auto.fecha)}` : c.tasaBcv === tasa ? "de la nota de cobro" : "escrita aquí";
  const moneda = tasa ? "Bs." : "$";
  const enMoneda = (usd: number) => (tasa ? usd * tasa : usd);
  const t = totales(c);

  // Agrupados: los renglones iguales (mismo servicio y precio) se suman en uno; así 30 evaluaciones caben en una línea
  const renglones: Renglon[] = useMemo(() => {
    if (detallar) return c.items.map((i) => ({ cantidad: i.cantidad, descripcion: i.descripcion, detalle: i.detalle, precio: i.precioUsd, ids: i.id ? [i.id] : [] }));
    const m = new Map<string, Renglon>();
    for (const i of c.items) {
      const k = `${i.descripcion.trim().toLowerCase()}|${i.precioUsd}`;
      const r = m.get(k);
      if (r) { r.cantidad += i.cantidad; if (i.id) r.ids.push(i.id); }
      else m.set(k, { cantidad: i.cantidad, descripcion: i.descripcion, detalle: "", precio: i.precioUsd, ids: i.id ? [i.id] : [] });
    }
    return [...m.values()];
  }, [c.items, detallar]);

  // Si no cabe en la franja, se junta el interlineado; si ni así cabe, se avisa (nunca se imprime sobre la leyenda)
  useLayoutEffect(() => {
    const el = contenido.current;
    if (!el) return;
    let activo = true;
    const medir = () => {
      if (!activo) return;
      const m = medirTalonario(el, alto);
      setCompacto(m.compacto);
      setDesborde(m.desborde);
    };
    medir();
    void document.fonts.ready.then(medir);
    return () => { activo = false; };
  }, [alto, renglones, numero, emision, direccion, tasa, condiciones, datosPago, c.observacion, c.empresa, c.rif, telefono, c.ivaPct, c.igtfPct]);

  // Dividir en dos facturas: la primera mitad de los renglones (como salen impresos) se queda; la otra pasa a una nota
  // nueva con su propio total. Cada factura totaliza solo lo suyo.
  const [dividir, setDividir] = useState(false);
  const [dividiendo, iniciarDivision] = useTransition();
  const mitad = Math.ceil(renglones.length / 2);
  const totalDe = (rs: Renglon[]) => rs.reduce((s, r) => s + r.cantidad * r.precio, 0);
  const divisible = editable && !guardado && c.estado !== "pagada" && c.estado !== "anulada" && renglones.length >= 2 && renglones.every((r) => r.ids.length > 0);
  const confirmarDivision = () => iniciarDivision(async () => {
    const r = await dividirCobro(c.id, renglones.slice(mitad).flatMap((x) => x.ids));
    if (!r.ok || !r.nuevoId) { setAviso(r); return; }
    setDividir(false);
    setAviso({ ok: true, mensaje: `Dividida en dos facturas. Imprime esta primero; la segunda (nota #${r.numero}) sale con el Nº siguiente.` });
    router.replace(`/imprimir/factura/${c.id}?segunda=${r.nuevoId}`);
  });

  const guardarNumero = (alImprimir = false) => {
    // La tasa impresa queda anotada en la nota de cobro (si cambió)
    if (editable && tasa && tasa !== c.tasaBcv && c.estado !== "pagada" && c.estado !== "anulada") void guardarTasaCobro(c.id, tasa);
    if (!editable || !numero.trim() || numero.trim() === guardado) return;
    iniciar(async () => {
      const r = await guardarNumeroFactura(c.id, numero);
      // Si se imprimió y no se guardó (duplicado, sin conexión…), que se vea qué número salió en el papel
      setAviso(!r.ok && alImprimir ? { ok: false, mensaje: `La factura se imprimió con el Nº ${limpiarNumeroFactura(numero)} pero no se guardó: ${r.mensaje} Corrígelo y vuelve a intentarlo.` } : r);
      if (r.ok) { const n = r.numero ?? numero.trim(); setGuardado(n); setNumero(n); }
    });
  };

  // Al imprimir (navegador o escritorio) se guarda el número aunque no se haya salido del campo
  const guardarAntes = useRef(guardarNumero);
  guardarAntes.current = (desdeImpresion = false) => { if (!guia && !desborde && numero.trim()) guardarNumero(desdeImpresion); };
  useEffect(() => {
    const antes = () => { if (!enEscritorio() || document.querySelector('.talonario-hoja[data-perfil="normal"]')) guardarAntes.current(true); };
    // Después de imprimir (navegador; el escritorio avisa por alImprimir) se ofrece la relación de pacientes
    const despues = () => { if (!enEscritorio()) setOfrecerRelacion(true); };
    window.addEventListener("beforeprint", antes);
    window.addEventListener("afterprint", despues);
    return () => { window.removeEventListener("beforeprint", antes); window.removeEventListener("afterprint", despues); };
  }, []);

  const sinNumero = !numero.trim();
  const propuesto = !guardado && numero.trim() === sugerido && !!sugerido;
  return (
    <div className="min-h-dvh bg-neutral-100 print:min-h-0 print:bg-white">
      <BarraImpresion
        volver={`/facturacion/${c.id}`}
        titulo={`Factura ${numero ? `Nº ${numero}` : "(sin número)"} · ${c.empresa}`}
        // Sin «ocupado»: al salir del campo Nº se guarda y, si eso apagaba el botón, el clic de imprimir se perdía (06-nov)
        bloqueado={sinNumero || desborde}
        talonarioDirecto={a4}
        bloqueoPdf={a4 && !guia && (!guardado || limpiarNumeroFactura(numero) !== limpiarNumeroFactura(guardado)) ? "Confirma y guarda el número del talonario antes de imprimir." : undefined}
        alImprimir={() => setOfrecerRelacion(true)}
        siguiente={relacion && <Button variant="outline" asChild><Link href={relacion}><ListChecks /> Relación de pacientes</Link></Button>}
      />
      <div className="mx-auto mb-4 max-w-[206mm] space-y-3 px-4 print:hidden">
        {relacion && ofrecerRelacion && (
          <div role="status" data-aviso="relacion" className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
            <ListChecks className="size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1"><div className="font-medium text-foreground">¿Imprimir también la relación de pacientes?</div><div className="text-muted-foreground">Trabajadores de esta factura con cargo, fecha y resultado. Sin diagnósticos.</div></div>
            <Button variant="ghost" onClick={() => setOfrecerRelacion(false)}>Ignorar</Button>
            <Button asChild><Link href={relacion}><ListChecks /> Imprimir relación</Link></Button>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 rounded-lg border bg-white p-3 text-sm shadow-sm sm:grid-cols-[10rem_9.5rem_9.5rem_minmax(0,1fr)]">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Nº de factura (talonario)</span>
            <Input value={numero} inputMode="numeric" placeholder="000123" disabled={!editable} onChange={(e) => setNumero(e.target.value)} onBlur={() => guardarNumero()} onKeyDown={(e) => e.key === "Enter" && guardarNumero()} className="font-mono text-foreground disabled:opacity-100" />
            <span className="block text-xs text-muted-foreground">{ocupado ? "Guardando…" : propuesto ? "Propuesto: el siguiente del talonario" : guardado && numero.trim() === guardado ? "Guardado en la nota de cobro" : numero.trim() ? "Se guarda al salir del campo o al imprimir" : "\u00a0"}</span>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Fecha de emisión</span>
            <Input type="date" value={emision} onChange={(e) => cambiarEmision(e.target.value || emisionInicial)} />
            <span className="block text-xs text-muted-foreground">{fechaEnLetras(emision)}</span>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Tasa BCV (Bs/$)</span>
            <Input value={tasaTxt} inputMode="decimal" placeholder="Ej. 896,1225" disabled={!editable || tasaFija} onChange={(e) => setTasaTxt(e.target.value)} className="font-mono text-foreground disabled:opacity-100" />
            <span className="block text-xs text-muted-foreground">{tasaFija ? "La del pago (nota pagada)" : tasa ? origenTasa : "Sin tasa: sale solo en $"}</span>
          </label>
          <div className="flex flex-col justify-start gap-1.5 pt-5">
            <label className="flex items-center gap-2"><input type="checkbox" checked={detallar} onChange={(e) => setDetallar(e.target.checked)} /> Un renglón por trabajador (sin agrupar)</label>
          </div>
          <div className="space-y-1 sm:col-span-4">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={a4} onChange={(e) => {
                const activo = e.currentTarget.checked;
                setA4(activo);
                try { localStorage.setItem(PERFIL, activo ? "a4" : "normal"); } catch {}
              }} />
              Talonario por el lado largo · Todas las impresoras
            </label>
            <p className="text-xs text-muted-foreground" role="status">
              {a4 ? "Se conserva al cambiar de impresora en este equipo. Elige A4 vertical, escala 100 % y sin ajuste a página. La factura ocupa la parte superior del PDF. Con una impresora nueva, prueba primero en papel blanco." : "Formato habitual de 206 × 146 mm, horizontal. Escala 100 % y sin encabezados."}
            </p>
          </div>
          <details className="group sm:col-span-4" open={ajuste.arriba !== 0 || ajuste.izquierda !== 0 || guia}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
              <Ruler className="size-4" /> Ajustar a mi impresora (mm)
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="flex items-center gap-1.5">Bajar <Input type="number" step="0.5" min={-2} max={10} value={ajuste.arriba} onChange={(e) => mover("arriba", Number(e.target.value))} className="h-8 w-20" /> mm</label>
                <label className="flex items-center gap-1.5">A la derecha <Input type="number" step="0.5" min={-5} max={5} value={ajuste.izquierda} onChange={(e) => mover("izquierda", Number(e.target.value))} className="h-8 w-20" /> mm</label>
                {(ajuste.arriba !== 0 || ajuste.izquierda !== 0) && <Button size="sm" variant="ghost" onClick={() => { setAjuste({ arriba: 0, izquierda: 0 }); try { localStorage.removeItem(CLAVE); } catch {} }}>Volver a 0</Button>}
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={guia} onChange={(e) => setGuia(e.target.checked)} /> Hoja de prueba: imprime la franja en papel blanco para calibrar</label>
              <p className="text-xs text-muted-foreground">Se guarda en este equipo. Pon la hoja de prueba sobre una del talonario a contraluz y corrige aquí si quedó corrida.</p>
            </div>
          </details>
        </div>
        {(ocupado || aviso) && (
          <p className="flex items-center gap-1.5 text-sm">
            {ocupado && <Loader2 className="size-4 animate-spin" />}
            {aviso && <span className={aviso.ok ? "inline-flex items-center gap-1 text-ok-texto" : "text-destructive"}>{aviso.ok && <Check className="size-4" />}{aviso.mensaje}</span>}
          </p>
        )}
        {sinNumero && <p className="rounded-md bg-aviso/10 px-3 py-2 text-sm text-aviso-texto">Escribe el número de la factura del talonario para poder imprimir.</p>}
        {segunda && (
          <div role="status" data-aviso="segunda" className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
            <Split className="size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-[14rem] flex-1">
              <div className="font-medium text-foreground">Factura 1 de 2. Imprime esta primero.</div>
              <div className="text-muted-foreground">{guardado ? `Después imprime la segunda (nota #${segunda.numero}): sale con el Nº siguiente al ${guardado}.` : `La segunda (nota #${segunda.numero}) toma el Nº siguiente cuando esta quede impresa.`} Cada una lleva su propio total.</div>
            </div>
            {guardado && <Button asChild><Link href={`/imprimir/factura/${segunda.id}`}><Split /> Imprimir factura 2</Link></Button>}
          </div>
        )}
        {desborde && (
          <div className="space-y-2 rounded-md bg-alerta/10 px-3 py-2 text-sm text-alerta-texto">
            <p className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>No caben {renglones.length} renglones en una hoja, ni con el interlineado junto. {detallar ? "Desmarca «Un renglón por trabajador» o divídela en dos facturas." : divisible ? "Divídela en dos facturas, cada una con su propio total." : guardado ? `Ya tiene el Nº ${guardado}: para dividirla, borra el número y sal del campo.` : "Divide la nota de cobro en dos para que entre en una hoja."}</span>
            </p>
            {divisible && !dividir && (
              <Button size="sm" onClick={() => setDividir(true)}><Split /> Dividir en 2 facturas</Button>
            )}
            {divisible && dividir && (
              <div className="rounded-md border bg-background p-3 text-foreground">
                <div className="font-medium">¿Dividir en dos facturas?</div>
                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                  <li>Factura 1 (esta nota #{c.numero}): renglones 1 al {mitad}.<b className="block font-mono text-foreground tabular-nums">Total {moneda} {num(enMoneda(totalDe(renglones.slice(0, mitad))))}</b></li>
                  <li>Factura 2 (nota nueva): renglones {mitad + 1} al {renglones.length}.<b className="block font-mono text-foreground tabular-nums">Total {moneda} {num(enMoneda(totalDe(renglones.slice(mitad))))}</b></li>
                  <li>La segunda no continúa a la primera: cada una suma solo lo suyo y lleva el Nº siguiente del talonario.</li>
                </ul>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" disabled={dividiendo} onClick={confirmarDivision}>{dividiendo ? <Loader2 className="animate-spin" /> : <Split />} Sí, dividir</Button>
                  <Button size="sm" variant="ghost" disabled={dividiendo} onClick={() => setDividir(false)}>Cancelar</Button>
                </div>
              </div>
            )}
          </div>
        )}
        {!tasa && <p className="rounded-md bg-aviso/10 px-3 py-2 text-sm text-aviso-texto">Sin tasa BCV para el {fecha(emision)}: los montos salen solo en dólares. Escribe la tasa arriba para facturar en bolívares.</p>}
        {compacto && !desborde && <p className="text-xs text-muted-foreground">Interlineado junto para que quepa en la franja (la letra no se achica).</p>}
      </div>

      {/* La hoja del talonario: en pantalla se dibujan en gris el membrete y la leyenda preimpresos (no se imprimen) */}
      {desborde && <p className="hidden print:block">La factura no cabe en la zona segura. Revisa los renglones antes de imprimir.</p>}
      <div className="overflow-x-auto px-4 print:overflow-visible print:px-0">
      <section data-perfil={a4 ? "a4" : "normal"} data-desborde={desborde ? "1" : "0"} className="talonario-hoja relative mx-auto mb-8 h-[146mm] w-[206mm] overflow-hidden bg-white font-doc text-[#111] shadow-[0_1px_2px_rgba(0,0,0,.08),0_12px_40px_rgba(16,40,36,.14)] [page:formalibre] print:m-0 print:h-[145.5mm] print:shadow-none">
        <div aria-hidden className="pointer-events-none absolute inset-x-[10mm] top-0 h-[30mm] border-b-2 border-dashed border-sky-300 print:hidden">
          <span className="absolute bottom-1 left-0 text-[10px] uppercase tracking-wide text-sky-400">Membrete preimpreso</span>
        </div>
        <div aria-hidden style={{ top: `${FRANJA.abajo}mm` }} className="pointer-events-none absolute inset-x-[10mm] bottom-0 border-t-2 border-dashed border-sky-300 print:hidden">
          <span className="absolute top-1 left-0 text-[10px] uppercase tracking-wide text-sky-400">Reserva para la leyenda preimpresa</span>
        </div>
        <div
          className={`absolute overflow-hidden ${guia ? "outline outline-1 outline-neutral-500" : ""}`}
          style={{ top: `${FRANJA.arriba + ajuste.arriba}mm`, left: `${FRANJA.lado + ajuste.izquierda}mm`, width: `${206 - 2 * FRANJA.lado}mm`, height: `${alto}mm` }}
        >
          {guia && <span className="absolute right-1 top-0.5 print:hidden font-mono text-[8px] text-neutral-500">franja {FRANJA.arriba}–{FRANJA.abajo} mm · {ajuste.arriba >= 0 ? "+" : ""}{ajuste.arriba} / {ajuste.izquierda >= 0 ? "+" : ""}{ajuste.izquierda} mm</span>}
          <div ref={contenido} data-compacto="0" className="fl-contenido group/fl text-[9pt] leading-snug data-[compacto=1]:leading-tight">
            <div className="fl-empresa">
              <div className="fl-id">
                <div className="fl-identidad">
                  <b className="fl-razon">{c.empresa}</b>
                  {c.rif && <span className="fl-rif">RIF: <b>{c.rif}</b></span>}
                </div>
                <span className="fl-numero">N.º <b>{limpiarNumeroFactura(numero) || "______"}</b></span>
                <span className="whitespace-nowrap">Emisión <b>{fecha(emision)}</b></span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 pb-1">
                <div className="min-w-0 break-words">Domicilio fiscal: {direccion || "—"}</div>
                {telefono && <div>Teléfono: {telefono}</div>}
                {c.desde && <div className="col-span-2">Período: del {fecha(c.desde)} al {fecha(c.hasta ?? c.desde)}</div>}
              </div>
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-neutral-500 text-left text-[8pt] uppercase tracking-wide text-neutral-700">
                  <th className="w-[12mm] py-0.5 pr-2 text-right font-semibold">Cant.</th>
                  <th className="py-0.5 font-semibold">Descripción</th>
                  {tasa ? (
                    <>
                      <th className="w-[17mm] whitespace-nowrap py-0.5 text-right font-semibold">Precio $</th>
                      <th className="w-[25mm] whitespace-nowrap py-0.5 text-right font-semibold">Precio Bs.</th>
                      <th className="w-[20mm] whitespace-nowrap py-0.5 text-right font-semibold">Monto $</th>
                      <th className="w-[28mm] whitespace-nowrap py-0.5 text-right font-semibold">Monto Bs.</th>
                    </>
                  ) : (
                    <>
                      <th className="w-[30mm] whitespace-nowrap py-0.5 text-right font-semibold">Precio unit. $</th>
                      <th className="w-[32mm] whitespace-nowrap py-0.5 text-right font-semibold">Monto $</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {renglones.map((r, k) => (
                  <tr key={k} className="border-b border-neutral-200 align-top">
                    <td className="py-[1px] pr-2 text-right tabular-nums">{r.cantidad}</td>
                    <td className="py-[1px]">{r.descripcion}{r.detalle && <span className="text-neutral-600"> · {r.detalle}</span>}{c.ivaPct === 0 && " (E)"}</td>
                    {tasa && <td className="whitespace-nowrap py-[1px] text-right font-mono tabular-nums">{num(r.precio)}</td>}
                    <td className="whitespace-nowrap py-[1px] text-right font-mono tabular-nums">{num(enMoneda(r.precio))}</td>
                    {tasa && <td className="whitespace-nowrap py-[1px] text-right font-mono tabular-nums">{num(r.cantidad * r.precio)}</td>}
                    <td className="whitespace-nowrap py-[1px] text-right font-mono tabular-nums">{num(enMoneda(r.cantidad * r.precio))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="fl-pie">
              <div className="fl-totales">
                  <div className="fl-importe"><span>{c.ivaPct === 0 ? "Monto exento" : "Base imponible"}</span><span className="font-mono tabular-nums">{num(enMoneda(t.subtotal))}</span></div>
                  {c.ivaPct > 0 && <div className="fl-importe"><span>IVA {c.ivaPct} %</span><span className="font-mono tabular-nums">{num(enMoneda(t.iva))}</span></div>}
                  {c.igtfPct > 0 && <div className="fl-importe"><span>IGTF {c.igtfPct} %</span><span className="font-mono tabular-nums">{num(enMoneda(t.igtf))}</span></div>}
                  <div className="fl-total"><span>TOTAL A PAGAR {moneda}</span><span className="font-mono tabular-nums">{num(enMoneda(t.total))}</span></div>
                  {tasa && <div className="fl-total"><span>TOTAL EN DÓLARES $</span><span className="font-mono tabular-nums">{num(t.total)}</span></div>}
              </div>
              <div className="fl-notas">
                {c.ivaPct === 0 && <span>(E) Exento del IVA. </span>}
                {tasa && <span>Tasa BCV{auto && auto.tasa === tasa ? ` del ${fecha(auto.fecha)}` : ""}: Bs. {cifraTasa(tasa)} por dólar. </span>}
                {condiciones && <span>{condicionPago.antes}{condicionPago.frase && <strong><em className="fl-condicion-bcv">{condicionPago.frase}</em></strong>}{condicionPago.despues} </span>}
                {c.observacion && <span>{c.observacion}</span>}
              </div>
              {(transferencias.titular.length > 0 || transferencias.bancos.length > 0) && (
                <div className="fl-bancos">
                  {transferencias.titular.length > 0 && <div><b>Titular </b>{transferencias.titular.join(" · ")}</div>}
                  <div className="fl-cuentas">{transferencias.bancos.map((banco, i) => <span key={i}>{banco}</span>)}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}

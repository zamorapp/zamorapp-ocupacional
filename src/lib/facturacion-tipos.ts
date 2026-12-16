// Facturación: tipos, totales y formato de moneda (servidor y cliente).

export type Categoria = "consulta" | "evaluacion" | "paraclinico" | "informe" | "asesoria" | "evaluacion_puesto" | "formacion" | "otro";
export type Unidad = "servicio" | "hora" | "trabajador" | "mes";
export type EstadoCobro = "borrador" | "emitida" | "pagada" | "anulada" | "aprobado" | "rechazado" | "convertido";
export type TipoCobro = "cobro" | "presupuesto";

export type Servicio = {
  id: string;
  codigo: string;
  nombre: string;
  categoria: Categoria;
  unidad: Unidad;
  precioUsd: number;
  motivos: string;
  activo: boolean;
};

export type ItemCobro = {
  id?: string;
  servicioId: string | null;
  consultaId: string | null;
  descripcion: string;
  detalle: string;
  cantidad: number;
  precioUsd: number;
};

export type Cobro = {
  id: string;
  numero: number;
  empresaId: string;
  empresa: string;
  rif: string;
  fecha: string;
  desde: string | null;
  hasta: string | null;
  estado: EstadoCobro;
  tasaBcv: number | null;
  ivaPct: number;
  igtfPct: number;
  observacion: string;
  numeroFacturaFiscal: string;
  fechaPago: string | null;
  tipo: TipoCobro;
  vence: string | null;
  presupuestoId: string | null;
  porAgente?: string | null; // nombre de la llave del agente que la armó en borrador (20261030961000)
  items: ItemCobro[];
  pagos: PagoCobro[];
};

// Abono o pago de una nota de cobro: cómo se pagó, con qué referencia y cuánto (en $; si fue en Bs, a la tasa del día)
export type MetodoPago = "transferencia" | "pago_movil" | "zelle" | "binance" | "efectivo_usd" | "efectivo_bs" | "otro";
export type PagoCobro = { id: string; fecha: string; metodo: MetodoPago; referencia: string; montoUsd: number; tasaBcv: number | null };

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  transferencia: "Transferencia en Bs",
  pago_movil: "Pago móvil",
  zelle: "Zelle",
  binance: "Binance",
  efectivo_usd: "Efectivo en $",
  efectivo_bs: "Efectivo en Bs",
  otro: "Otro",
};
// Métodos que se cobran en bolívares: piden la tasa del día del pago
export const METODO_EN_BS: MetodoPago[] = ["transferencia", "pago_movil", "efectivo_bs"];

// Lo abonado y lo que falta; «cubierta» con medio centavo de holgura por redondeo
export function saldo(c: Pick<Cobro, "items" | "ivaPct" | "igtfPct" | "tasaBcv" | "pagos">) {
  const total = totales(c).total;
  const pagado = Math.round(c.pagos.reduce((s, p) => s + p.montoUsd, 0) * 100) / 100;
  const falta = Math.max(0, Math.round((total - pagado) * 100) / 100);
  return { total, pagado, falta, cubierta: pagado > 0 && falta < 0.005 };
}

export type Atencion = {
  id: string;
  trabajadorId: string;
  fecha: string;
  estado: string;
  paciente: string;
  cedula: string;
  cargo: string | null;
  motivo: string | null;
  motivoCodigo: string | null;
  aptitud: string | null;
  cobroId: string | null;
  proyectoId: string | null;
  contrato: string | null;
  precioExternoUsd: number | null;
};

// Solo estos campos pasan a la pantalla de cobro. Nunca viaja la nota de la consulta.
export type AtencionPorCobrar = Pick<Atencion, "id" | "paciente" | "cedula" | "fecha" | "motivo" | "motivoCodigo" | "contrato" | "precioExternoUsd"> & {
  cura: { consultaUsd: number; curaUsd: number; totalUsd: number } | null;
};

export const CODIGO_CURA = "PROC-CURA";
export const CONCEPTO_CURA = "Cura y consulta";

export function esServicioCura(s: Servicio) {
  const codigo = s.codigo.trim().toUpperCase();
  return codigo === CODIGO_CURA || codigo === "CURA" ||
    (!s.motivos.trim() && /^(realizaci[oó]n de )?curas?$/i.test(s.nombre.trim()));
}

// Una tarifa combinada no tiene una única clave de catálogo. La vinculación
// con la atención se conserva para impedir un segundo cobro de la misma visita.
export function renglonAtencion(a: AtencionPorCobrar, servicio: Servicio | null, precioUsd: number, combinar: boolean): ItemCobro {
  const externa = a.precioExternoUsd !== null;
  const conCura = !externa && combinar && a.cura !== null;
  return {
    servicioId: externa || conCura ? null : servicio?.id ?? null,
    consultaId: a.id,
    descripcion: externa ? "Evaluación médica externa" : conCura ? CONCEPTO_CURA : servicio?.nombre ?? "",
    detalle: `${a.paciente} · ${a.cedula} · ${a.fecha.split("-").reverse().join("/")}${a.contrato ? ` · Contrato ${a.contrato}` : ""}`,
    cantidad: 1,
    precioUsd: a.precioExternoUsd ?? precioUsd,
  };
}

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  consulta: "Consulta",
  evaluacion: "Evaluación médica",
  paraclinico: "Paraclínico",
  informe: "Informe",
  asesoria: "Asesoría",
  evaluacion_puesto: "Evaluación de puesto",
  formacion: "Formación",
  otro: "Otro",
};

export const ETIQUETA_UNIDAD: Record<Unidad, string> = { servicio: "servicio", hora: "hora", trabajador: "trabajador", mes: "mes" };

export const ETIQUETA_ESTADO_COBRO: Record<EstadoCobro, string> = {
  borrador: "Borrador",
  emitida: "Emitida",
  pagada: "Pagada",
  anulada: "Anulada",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
  convertido: "Convertido en cobro",
};

// En un presupuesto "emitida" se lee como "Enviado"
export const etiquetaEstado = (tipo: TipoCobro, e: EstadoCobro) => (tipo === "presupuesto" && e === "emitida" ? "Enviado" : ETIQUETA_ESTADO_COBRO[e]);

export function totales(c: Pick<Cobro, "items" | "ivaPct" | "igtfPct" | "tasaBcv">) {
  const subtotal = c.items.reduce((s, i) => s + i.cantidad * i.precioUsd, 0);
  const iva = (subtotal * c.ivaPct) / 100;
  const igtf = ((subtotal + iva) * c.igtfPct) / 100;
  const total = subtotal + iva + igtf;
  return { subtotal, iva, igtf, total, totalBs: c.tasaBcv ? total * c.tasaBcv : null };
}

export const usd = (n: number) => `$ ${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const bs = (n: number) => `Bs. ${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Servicio que corresponde a una atención según su motivo (PRE → Evaluación pre-empleo…)
export function servicioParaMotivo(servicios: Servicio[], motivoCodigo: string | null) {
  if (!motivoCodigo) return null;
  const c = motivoCodigo.toUpperCase();
  return servicios.find((s) => s.activo && !esServicioCura(s) && s.motivos.split(",").map((x) => x.trim().toUpperCase()).includes(c)) ?? null;
}

// 000123 → 000124 conservando ceros y prefijo (00-000123 → 00-000124)
export function siguienteNumero(previos: string[]): string {
  let mejor: { valor: number; texto: string } | null = null;
  for (const p of previos) {
    const m = /^(.*?)(\d+)$/.exec(p?.trim() ?? "");
    if (!m) continue;
    const valor = Number(m[2]);
    if (!mejor || valor > mejor.valor) mejor = { valor, texto: m[1] + String(valor + 1).padStart(m[2].length, "0") };
  }
  return mejor?.texto ?? "";
}

// Nº del talonario escrito a mano («Nº 000123», «N° 123», «000 123»): queda solo el número
export function limpiarNumeroFactura(s: string) {
  return s.trim().replace(/^n\s*[º°o]?\s*\.?\s*(?=\d)/i, "").replace(/\s+/g, "");
}

// Trabajos del período, además de las consultas, que se pueden agregar a la factura (Cesar, 12-nov-2026):
// vigilancia epidemiológica, evaluaciones de puestos (ergonómicas, de riesgos, psicosociales). Se proponen con el
// servicio de su categoría; el «detalle» identifica el trabajo para no proponerlo dos veces.
export type SugerenciaCobro = { clave: string; categoria: Categoria; titulo: string; detalle: string; fecha: string };

export function servicioParaCategoria(servicios: Servicio[], categoria: Categoria) {
  return servicios.find((s) => s.activo && s.categoria === categoria) ?? null;
}

// Deja 4 mm antes de la leyenda preimpresa que comienza cerca de los 130 mm.
export const franjaTalonario = { arriba: 33, abajo: 126, lado: 12 } as const;
export const MAX_COPIAS_TALONARIO = 99;
export function altoDisponible(desplazamiento: number) {
  return franjaTalonario.abajo - franjaTalonario.arriba - desplazamiento;
}
// En el formato de transferencias se mantienen literalmente los datos escritos por la organización.
// Una línea de pago móvil puede mencionar un banco sin ser una cuenta de transferencia.
export function transferenciasTalonario(texto: string) {
  const lineas = texto.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const otroMedio = /^(?:pago\s*m[oó]vil|binance(?:\s+pay)?|zelle)\b/i;
  const cuenta = /\b(?:banco|banesco|cta\.?|cuenta|iban)\b/i;
  const bancos = lineas.filter(l => !otroMedio.test(l) && cuenta.test(l));
  const titular = lineas.filter(l => !otroMedio.test(l) && !cuenta.test(l));
  return { titular, bancos };
}
export function medirTalonario(el: HTMLElement, mm: number) {
  const limite = Math.round(mm * 96 / 25.4);
  el.dataset.midiendo = "1";
  el.dataset.compacto = "0";
  if (el.scrollHeight > limite) el.dataset.compacto = "1";
  const resultado = { compacto: el.dataset.compacto === "1", desborde: el.scrollHeight > limite || el.scrollWidth > el.clientWidth + 1 };
  delete el.dataset.midiendo;
  return resultado;
}


export function ajustarMargenTalonario(eje: "arriba" | "izquierda", valor: number) {
  if (!Number.isFinite(valor)) return 0;
  return Math.max(eje === "arriba" ? -2 : -5, Math.min(eje === "arriba" ? 10 : 5, Math.round(valor * 2) / 2));
}
export function condicionesTransferencia(texto: string) {
  // Esta frase enumera los medios que se excluyen de la forma de transferencias.
  // Las condiciones de pago, retenciones y cualquier otra instrucción siguen intactas.
  return texto.replace(/\bSe acepta Binance Pay, pago m[oó]vil o transferencia bancaria\.(?:\s+|$)/gi, "").trim();
}

// La cláusula estándar se identifica completa para respetar los acuerdos particulares de cada empresa.
export function destacarCondicionBCV(texto: string) {
  const frase = "Los pagos en bolívares se calculan a la tasa oficial del Banco Central de Venezuela (BCV) vigente el día en que se emite el pago.";
  const patron = /(?:^|(?<=[.!?]\s))Los pagos(?: en bolívares)? se (?:calculan|realizan) a la tasa oficial del Banco Central de Venezuela(?: \(BCV\))? vigente el día (?:del pago|en que se emite el pago)(?:\.|$)/iu;
  const m = patron.exec(texto);
  if (!m) return { antes: texto, frase: "", despues: "" };
  return { antes: texto.slice(0, m.index), frase, despues: texto.slice(m.index + m[0].length) };
}

// Los cuatro apartados los proporciona el profesional. No se deduce una
// autorización del diagnóstico ni se da por aceptado un informe anterior.
export const camposConsentimiento = [
  "Finalidad y alcance de la consulta",
  "Beneficios, riesgos y molestias",
  "Alternativas y consecuencias de no realizarla",
  "Uso de la información y destinatarios autorizados",
] as const;
export const LIMITE_CONSENTIMIENTO = 240;

export function camposCompletos(datos: unknown): datos is string[] {
  return Array.isArray(datos) && datos.length === camposConsentimiento.length &&
    Array.from(datos).every(t => typeof t === "string" && t.length <= LIMITE_CONSENTIMIENTO &&
      t.replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, "").trim().length >= 4 && /\p{L}/u.test(t) &&
      !/[\p{Cc}\p{Bidi_Control}]/u.test(t));
}

export function destinoConsentimiento(ruta: string) {
  const parametros = new URLSearchParams(ruta.slice(ruta.indexOf("?") + 1));
  return /^\/imprimir\/informe\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\?/i.test(ruta) &&
    parametros.get("clinica") === "1" && !parametros.has("version") && !parametros.has("borrador");
}

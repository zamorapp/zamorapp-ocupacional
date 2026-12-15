// Una palabra puede estar en cualquiera de los nombres o apellidos, sin exigir
// que estén juntos. No usamos el texto del usuario como operador ni expresión regular.
const normalizar = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function prepararBusquedaPersona(texto: string) {
  const q = normalizar(texto.trim());
  const digitos = q.replace(/\D/g, "");
  // Conservar juntos los dígitos de una cédula con prefijo, puntos o espacios.
  const esNumero = !!digitos && /^(?:[vejp]\s*[-.]?\s*)?[\d.\s+()-]+$/.test(q);
  const terminos = esNumero ? [digitos] : [...new Set(q.match(/[\p{L}\p{N}]+/gu) ?? [])];
  return { terminos, digitos, esNumero, vacia: !q };
}

type Busqueda = ReturnType<typeof prepararBusquedaPersona>;

export function indicePersona(...campos: (string | number | null | undefined)[]) {
  return campos.map((campo) => normalizar(String(campo ?? "")).replace(/[^\p{L}\p{N}]/gu, "")).join(" ");
}

export function coincidePersona(indice: string, busqueda: Busqueda) {
  return busqueda.vacia || (busqueda.terminos.length > 0 && busqueda.terminos.every((t) => indice.includes(t)));
}

// En Escritorio PostgreSQL usa locale C. Incluimos las mayúsculas acentuadas
// aunque imatch ya resuelva el cambio de caja de las letras ASCII.
const variantes: Record<string, string> = {
  a: "[aáÁàÀäÄâÂãÃ]", e: "[eéÉèÈëËêÊ]", i: "[iíÍìÌïÏîÎ]",
  o: "[oóÓòÒöÖôÔõÕ]", u: "[uúÚùÙüÜûÛ]", n: "[nñÑ]", c: "[cçÇ]",
};

export function filtroPersona(texto: string) {
  const { terminos, digitos, esNumero } = prepararBusquedaPersona(texto);
  // Acotar el tamaño de la URL tras expandir acentos. Nunca quitar palabras
  // para hacer caber una consulta, porque se ampliarían sus resultados.
  if (texto.trim().length > 120 || terminos.length > 16 || terminos.join("").length < 2) return null;
  if (esNumero) return digitos.length >= 4 ? { cedula: digitos.split("").join("[^0-9]*") } : null;
  const condiciones = terminos.map((t) => {
    const patron = t.replace(/[aeiounc]/g, (letra) => variantes[letra]);
    return "or(nombres.imatch." + patron + ",apellidos.imatch." + patron + ")";
  });
  return { nombres: "and(" + condiciones.join(",") + ")" };
}

export const TAMANO_PAGINA_PERSONAS = 12;

export function inicioPaginaPersonas(pagina: number) {
  if (!Number.isSafeInteger(pagina) || pagina < 0 || !Number.isSafeInteger((pagina + 1) * TAMANO_PAGINA_PERSONAS)) {
    throw new Error("Página de búsqueda inválida.");
  }
  return pagina * TAMANO_PAGINA_PERSONAS;
}

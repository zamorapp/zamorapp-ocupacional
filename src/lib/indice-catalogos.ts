// Índices de consulta. Solo CIE-10, que es público, se comparte entre sesiones.
// Los inventarios de la organización viven en el editor abierto, nunca en almacenamiento web.
import type { Item } from "./listas";

type Entrada = { codigo: string; nombre: string; busqueda: string };
type Medicina = Entrada & { id: string; detalle: string; propia: boolean; cantidades: string[] };
type Diagnostico = { cie10: string; descripcion: string; usos: number };
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palabras = (s: string) => plano(s.trim().slice(0, 200)).match(/[a-z0-9]+(?:\.[a-z0-9]+)*/g) ?? [];
const normalizarMedicina = (s: string) => plano(s).replace(/(\d),(?=\d)/g, "$1.");

// Cada número se conserva entero. Si lleva unidad, también se registra el par
// para que «5 mg» no coincida con el volumen en «500 mg/5 ml».
function cantidades(texto: string) {
  const tokens: string[] = [];
  for (const [, numero, unidad] of texto.matchAll(/(\d+(?:\.\d+)?)(?:\s*(mg|g|µg|μg|mcg|kg|ml|l|ui|meq|%)(?![a-z]))?/gu)) {
    tokens.push(numero);
    if (unidad) tokens.push(numero + unidad);
  }
  return tokens;
}

function entrada(codigo: string, nombre: string): Entrada {
  return { codigo, nombre, busqueda: plano(`${codigo} ${codigo.replace(".", "")} ${nombre}`) };
}

export function indicePropio(items: Pick<Item, "codigo" | "nombre" | "activo">[]) {
  return items.filter(i => i.activo).map(i => entrada(i.codigo ?? "", i.nombre));
}

export function indiceCie(filas: string[][]) {
  return filas.map(([codigo, nombre]) => entrada(codigo, nombre));
}

// El instalador contiene el mismo archivo que alimenta public.cie10. No se pide a la nube.
let cie: Promise<Entrada[]> | undefined;
export function cargarCieLocal() {
  return cie ??= import("../../supabase/datos/cie10.json")
    .then(m => indiceCie(m.default))
    .catch((error) => { cie = undefined; throw error; });
}

// Tope por origen. Una coincidencia exacta de código o nombre no puede quedar fuera
// aunque antes aparezcan muchos resultados parciales.
function buscar<T extends Entrada>(lista: T[], texto: string, limite: number, p: string[] = palabras(texto)) {
  if (!p.length || texto.trim().length < 2) return [];
  const frase = plano(texto.trim());
  const exactas: T[] = [], inicio: T[] = [], otras: T[] = [];
  for (const e of lista) {
    if (!p.every(t => e.busqueda.includes(t))) continue;
    const codigo = plano(e.codigo);
    const nombre = plano(e.nombre);
    const grupo = codigo === frase || codigo.replace(".", "") === frase || nombre === frase ? exactas
      : nombre.startsWith(frase) || codigo.startsWith(frase) ? inicio : otras;
    if (grupo.length < limite) grupo.push(e);
  }
  return [...exactas, ...inicio, ...otras].slice(0, limite);
}

export function buscarDiagnosticosLocales(propios: Entrada[], oficiales: Entrada[], texto: string): Diagnostico[] {
  return [
    ...buscar(propios, texto, 25).map(i => ({ cie10: i.codigo, descripcion: i.nombre, usos: 1000000 })),
    ...buscar(oficiales, texto, 20).map(i => ({ cie10: i.codigo, descripcion: i.nombre, usos: 0 })),
  ];
}

// El alias solo ayuda a encontrar el medicamento. La selección y la indicación
// siguen tomando el registro original, con su presentación y concentración.
const SINONIMOS: [string, string][] = [
  ["paracetamol", "acetaminofen"], ["diclofenaco", "diclofenac"], ["amlodipino", "amlodipina"], ["levofloxacina", "levofloxacino"],
  ["moxifloxacina", "moxifloxacino"], ["ciprofloxacina", "ciprofloxacino"], ["finasterida", "finasteride"], ["irbesartan", "ibersartan"],
  ["acido acetilsalicilico", "aspirina"], ["butilbromuro de hioscina", "buscapina"], ["metamizol", "dipirona"], ["hioscina", "escopolamina"],
];

export function indiceMedicinas(items: Item[], indicacion: (texto: string | null) => Record<string, string>) {
  const propias: Medicina[] = [], otras: Medicina[] = [];
  const ids = new Set<string>();
  for (const m of items) {
    if (!m.activo || ids.has(m.id)) continue;
    ids.add(m.id);
    const pre = indicacion(m.texto);
    const detalle = [[pre.presentacion, pre.concentracion].filter(Boolean).join(" "), pre.marcas && `marca: ${pre.marcas}`].filter(Boolean).join(" · ");
    const base = normalizarMedicina(`${m.nombre} ${detalle}`);
    const alias = SINONIMOS.flatMap(([a, b]) => (base.includes(a) ? [b] : base.includes(b) ? [a] : []));
    const propia = m.datos?.propio === true;
    (propia ? propias : otras).push({
      id: m.id, nombre: m.nombre, codigo: "", detalle, propia,
      busqueda: [base, ...alias].join(" "), cantidades: cantidades(base),
    });
  }
  return { propias, otras };
}

export function buscarMedicinasLocales(indice: ReturnType<typeof indiceMedicinas>, texto: string) {
  // Conservar el separador decimal de las concentraciones y las unidades.
  const q = normalizarMedicina(texto.trim().slice(0, 200));
  const p = q.match(/\d+(?:\.\d+)?|[a-zµμ]+|%/gu) ?? [];
  const medidas = cantidades(q);
  const compatibles = (lista: Medicina[]) => medidas.length
    ? lista.filter(m => medidas.every(t => m.cantidades.includes(t))) : lista;
  return [...buscar(compatibles(indice.propias), q, 20, p), ...buscar(compatibles(indice.otras), q, 40, p)];
}

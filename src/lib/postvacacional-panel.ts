import { sumarDias } from "./fecha";
import { ciclosVacacionales, type CicloVacacional, type ConsultaVacacional } from "./postvacacional";

export type Seguimiento = CicloVacacional & {
  trabajador: string;
  nombre: string;
  empresa: string;
  manual: string | null;
  fecha: string | null;
  fuente: "indicada" | "regreso" | "promedio" | "pendiente";
};

export type Previa = {
  id: string; empresa_id: string; trabajador_id: string;
  trabajadores: { estado: string; empresa_id: string; nombres: string; apellidos: string } | null;
  empresas: { razon_social: string; activa: boolean; avisos_apagados: string[] | null } | null;
};
export type Vinculo = { empresa_id: string; trabajador_id: string };
export type Preferencia = Vinculo & {
  consulta_id: string; usuario_id: string; fecha_manual: string | null; apagada: boolean;
};

export function sePuedeSeguir(p: Previa) {
  return p.empresas?.activa && !p.empresas.avisos_apagados?.includes("post_vacacional") &&
    p.trabajadores?.empresa_id === p.empresa_id && ["activo", "reposo"].includes(p.trabajadores.estado);
}

export function fechaPermitida(valor: string, ciclo: CicloVacacional) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) && valor > ciclo.pre &&
    (!ciclo.regreso || valor >= ciclo.regreso) &&
    new Date(valor + "T12:00:00Z").getUTCDate() === Number(valor.slice(8));
}

function agrupar<T extends Vinculo>(datos: T[]) {
  const map = new Map<string, T[]>();
  for (const d of datos) {
    const clave = d.empresa_id + "/" + d.trabajador_id;
    const grupo = map.get(clave) ?? [];
    grupo.push(d);
    map.set(clave, grupo);
  }
  return map;
}

// Todos los datos provienen de la organización y los permisos de la sesión.
// Compartir el trabajador, sin compartir empresa, nunca basta para unir ciclos.
export function armarSeguimientos(usuario: string, previas: Previa[], visitas: (ConsultaVacacional & Vinculo)[],
  descansos: (Vinculo & { desde: string; regreso: string })[], preferencias: Preferencia[]) {
  const medicina = agrupar(visitas);
  const vacaciones = agrupar(descansos);
  const misAvisos = new Map(preferencias.filter(s => s.usuario_id === usuario).map(s => [s.consulta_id, s]));
  const resultado: Seguimiento[] = [];
  for (const [clave, filas] of agrupar(previas.filter(sePuedeSeguir))) {
    const elegidas = new Map(filas.map(p => [p.id, p]));
    const historial = medicina.get(clave) ?? [];
    const diasConPrevia = new Set(historial.filter(c => c.codigo === "PREV" && elegidas.has(c.id)).map(c => c.fecha));
    // Si hay una copia importada el mismo día, prevalece la PREV que se puede gestionar.
    const visitasUnicas = historial.filter(c => c.codigo !== "PREV" || elegidas.has(c.id) || !diasConPrevia.has(c.fecha));
    const ciclos = ciclosVacacionales(visitasUnicas, vacaciones.get(clave) ?? []);
    for (const ciclo of ciclos) {
      const p = elegidas.get(ciclo.id);
      if (!p?.trabajadores || !p.empresas) continue;
      const aviso = misAvisos.get(ciclo.id);
      if (aviso && (aviso.trabajador_id !== p.trabajador_id || aviso.empresa_id !== p.empresa_id || aviso.apagada)) continue;
      const manual = aviso?.fecha_manual ?? null;
      const indicada = manual && fechaPermitida(manual, ciclo) ? manual : null;
      const estimada = ciclo.promedio === null ? null : sumarDias(ciclo.pre, ciclo.promedio);
      resultado.push({
        ...ciclo, trabajador: p.trabajador_id, nombre: [p.trabajadores.nombres, p.trabajadores.apellidos].join(" ").trim(),
        empresa: p.empresas.razon_social, manual, fecha: indicada ?? ciclo.regreso ?? estimada,
        fuente: indicada ? "indicada" : ciclo.regreso ? "regreso" : estimada ? "promedio" : "pendiente",
      });
    }
  }
  // Una POSV ya firmada cambia la etiqueta, pero solo Apagar alerta la retira.
  return resultado.sort((a, b) => Number(!!a.post) - Number(!!b.post)
    || (a.fecha ?? "").localeCompare(b.fecha ?? "") || b.pre.localeCompare(a.pre) || a.id.localeCompare(b.id));
}

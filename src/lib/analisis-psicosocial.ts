import { APARTADOS, ordenarPorRojo, type Dimension, type Medida, type Resultados } from "./psicosocial";

// Filtro adicional tras la función SQL. Si queda un resto pequeño no se puede
// revelar por diferencia con el total. No se consulta ninguna respuesta individual.
export function protegerDesglose(r: Resultados): Resultados {
  const m = r.minimo;
  const valido = (d: Dimension[] | undefined, n: number) =>
    d?.length === APARTADOS.length && APARTADOS.every(({ n: apart }) => {
      const fila = d.find((x) => x.apartado === apart);
      return !!fila && [fila.rojo, fila.amarillo, fila.verde].every((x) => Number.isInteger(x) && x >= 0)
        && fila.verde + fila.amarillo + fila.rojo === n;
    });
  if (!r.suficiente || r.abierta !== false || !Number.isInteger(m) || m < 3 ||
    !Number.isInteger(r.total) || r.total < m || !valido(r.dimensiones, r.total)) {
    return { ...r, suficiente: false, dimensiones: undefined, grupos: undefined, sin_grupo: undefined };
  }
  const grupos = r.grupos ?? [];
  if (!grupos.length) return r;
  const resto = r.total - grupos.reduce((n, g) => n + g.n, 0);
  if ((resto !== 0 && resto < m) || grupos.some((g) => !Number.isInteger(g.n) ||
    g.n < m || r.total - g.n < m || !valido(g.dimensiones, g.n))) {
    return { ...r, grupos: [], sin_grupo: r.total };
  }
  return r;
}

// Comparación descriptiva. No es una puntuación, ni un diagnóstico individual.
export function analizarPlan(res: Resultados, medidas: Medida[]) {
  const r = protegerDesglose(res);
  if (!r.suficiente || !r.dimensiones) return [];
  return ordenarPorRojo([...r.dimensiones]).map((d) => {
    const plan = medidas.filter((m) => m.apartado === d.apartado && m.medida.trim());
    const faltan = plan.filter((m) => !m.responsable.trim() || !m.plazo.trim()).length;
    const estado = !plan.length ? "Sin medida" : faltan ? "Falta responsable o plazo" : "Plan definido";
    const comparar = (r.grupos ?? []).map((g) => {
      const fila = g.dimensiones.find((a) => a.apartado === d.apartado)!;
      const diferencia = Math.round((fila.rojo / g.n - d.rojo / r.total) * 100);
      return { nombre: g.nombre, id: g.id, diferencia, n: g.n };
    });
    return { ...d, nombre: APARTADOS[d.apartado - 1].corto, estado, comparar };
  });
}

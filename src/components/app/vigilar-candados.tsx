"use client";

import { useEffect, useState } from "react";

type Vigencia = { firma: string; restante: number | null };

// El reloj local no concede acceso. La base decide en cada operación, incluso entre dos refrescos.
export function VigilarCandados({ inicial }: { inicial: Vigencia | null }) {
  const [ocultar, ocultarDatos] = useState(false);
  const firma = inicial?.firma;
  const restante = inicial?.restante;
  useEffect(() => {
    if (!firma) return;
    let detenido = false;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let peticion: AbortController | null = null;
    const cubrir = () => {
      peticion?.abort();
      ocultarDatos(true);
    };
    function programar(ms: number | null) {
      clearTimeout(reloj);
      if (ms !== null) reloj = setTimeout(() => { cubrir(); comprobar(); }, Math.min(Math.max(0, ms), 2147483000));
    }
    async function comprobar() {
      if (detenido || document.hidden) return;
      if (!navigator.onLine) return cubrir();
      peticion?.abort();
      const control = new AbortController();
      peticion = control;
      const inicio = performance.now();
      const limite = setTimeout(() => { control.abort(); ocultarDatos(true); }, 12000);
      try {
        const r = await fetch("/api/actividades", { cache: "no-store", signal: control.signal });
        if (r.redirected) return window.location.reload();
        if (!r.ok) throw Error();
        const actual: Vigencia | null = await r.json();
        if (detenido || control.signal.aborted) return;
        if (!actual || actual.firma !== firma) {
          ocultarDatos(true);
          window.location.reload();
          return;
        }
        if (actual.firma.endsWith("/?")) return cubrir();
        programar(actual.restante === null ? null : actual.restante - (performance.now() - inicio));
        ocultarDatos(false);
      } catch {
        if (!detenido && !control.signal.aborted) ocultarDatos(true);
      } finally {
        clearTimeout(limite);
      }
    }
    function visibilidad() {
      if (document.hidden) cubrir();
      else comprobar();
    }
    programar(restante ?? null);
    comprobar();
    const periodo = setInterval(comprobar, 45000);
    window.addEventListener("online", comprobar);
    window.addEventListener("offline", cubrir);
    window.addEventListener("focus", comprobar);
    window.addEventListener("pageshow", comprobar);
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      detenido = true;
      peticion?.abort();
      clearTimeout(reloj);
      clearInterval(periodo);
      window.removeEventListener("online", comprobar);
      window.removeEventListener("offline", cubrir);
      window.removeEventListener("focus", comprobar);
      window.removeEventListener("pageshow", comprobar);
      document.removeEventListener("visibilitychange", visibilidad);
    };
  }, [firma, restante]);
  if (!inicial || (!ocultar && !inicial.firma.endsWith("/?"))) return null;
  return <div role="alert" data-espera-permisos="" className="fixed inset-0 z-[9999] grid place-items-center bg-background p-6">
    <style>{'body * { visibility: hidden !important } body [data-espera-permisos], body [data-espera-permisos] * { visibility: visible !important }'}</style>
    <div className="max-w-sm space-y-3 text-center">
      <p>Necesitamos conexión para comprobar tus permisos.</p>
      <button className="rounded-lg border px-4 py-2" onClick={() => window.location.reload()}>Volver a comprobar</button>
    </div>
  </div>;
}

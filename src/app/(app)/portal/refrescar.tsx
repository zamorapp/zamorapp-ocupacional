"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

const CADA_MS = 10_000;

// El portal vuelve a pedir los datos autorizados de la ruta, sin perder su filtro ni el estado de los formularios.
export function Refrescar() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const ultimo = useRef(-Infinity);
  useEffect(() => {
    const actualizar = (minimo: number) => {
      if (pendiente || document.visibilityState !== "visible" || !navigator.onLine) return;
      const ahora = performance.now();
      if (ahora - ultimo.current < minimo) return;
      ultimo.current = ahora;
      iniciar(() => router.refresh());
    };
    const alVolver = () => actualizar(1_000);
    const alRestaurar = (e: PageTransitionEvent) => { if (e.persisted) alVolver(); };
    const t = setInterval(alVolver, CADA_MS);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    window.addEventListener("online", alVolver);
    window.addEventListener("pageshow", alRestaurar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.removeEventListener("online", alVolver);
      window.removeEventListener("pageshow", alRestaurar);
    };
  }, [router, pendiente, iniciar]);
  return null;
}

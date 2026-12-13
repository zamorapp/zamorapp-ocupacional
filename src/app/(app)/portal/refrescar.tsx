"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { ESCRITORIO } from "@/lib/escritorio-actualizar";

const CADA_MS = 10_000;

// El portal vuelve a pedir los datos autorizados de la ruta, sin perder su filtro ni el estado de los formularios.
export function Refrescar({org}: {org?: string | null}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const ultimo = useRef(-Infinity);
  useEffect(()=>{
    if (!org || ESCRITORIO) return;
    const sb = crearClienteNavegador();
    let timer: ReturnType<typeof setTimeout>;
    const cambio = () => {
      clearTimeout(timer);
      timer = setTimeout(()=>{
        if (document.visibilityState!=="visible" || !navigator.onLine) return;
        ultimo.current=performance.now();
        window.dispatchEvent(new Event("zamorapp-portal"));
        iniciar(()=>router.refresh());
      },450);
    };
    const canal=sb.channel("portal-"+org)
      .on("postgres_changes",{event:"*",schema:"public",table:"pulso_portal",filter:"org_id=eq."+org},cambio)
      .on("postgres_changes",{event:"*",schema:"public",table:"citas",filter:"org_id=eq."+org},cambio)
      .subscribe();
    return ()=>{clearTimeout(timer);void sb.removeChannel(canal);};
  },[org,router,iniciar]);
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

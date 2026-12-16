"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { hayDestinoInterno, pasoPorTecla } from "@/lib/atajos-navegacion";

export function AtajosNavegacion() {
  const ruta = usePathname();
  const router = useRouter();
  useEffect(() => {
    // La consulta controla sus propios pasos y conserva incluso borradores.
    if (/^\/atencion\/[^/]+\/?$/.test(ruta)) return;
    let editado = false;
    const editar = () => { editado = true; };
    const tecla = (e: KeyboardEvent) => {
      const direccion = pasoPorTecla(e);
      if (editado && e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); return; }
      if (!direccion) return;
      if (editado || !hayDestinoInterno(direccion)) { e.preventDefault(); return; }
      e.preventDefault();
      if (direccion < 0) router.back();
      else router.forward();
    };
    document.addEventListener("input", editar, true);
    document.addEventListener("change", editar, true);
    window.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("input", editar, true);
      document.removeEventListener("change", editar, true);
      window.removeEventListener("keydown", tecla);
    };
  }, [ruta, router]);
  return null;
}

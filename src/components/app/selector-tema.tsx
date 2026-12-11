"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { aplicarTema, CLAVE_TEMA, leerTema, mostrarTema, type Tema } from "@/lib/tema";
import { cn } from "@/lib/utils";

const OPCIONES: { valor: Tema; titulo: string; icono: typeof Sun }[] = [
  { valor: "claro", titulo: "Claro", icono: Sun },
  { valor: "oscuro", titulo: "Oscuro", icono: Moon },
  { valor: "sistema", titulo: "Automático", icono: Monitor },
];

// Vive en la raíz, incluso con la cuenta cerrada, en el ingreso y en enlaces públicos.
export function TemaDelEquipo() {
  useEffect(() => {
    const medio = matchMedia("(prefers-color-scheme: dark)");
    const sistema = () => { if (leerTema() === "sistema") mostrarTema("sistema"); };
    const sincronizar = (e: StorageEvent) => {
      if (e.key === CLAVE_TEMA || e.key === null) mostrarTema(leerTema());
    };
    mostrarTema(leerTema());
    medio.addEventListener("change", sistema);
    window.addEventListener("storage", sincronizar);
    return () => {
      medio.removeEventListener("change", sistema);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);
  return null;
}

export function AlternarTema() {
  return <button type="button" className="za-tema" aria-label="Cambiar entre tema claro y oscuro"
    title="Cambiar tema · Automático en Mi cuenta"
    onClick={() => aplicarTema(document.documentElement.classList.contains("dark") ? "claro" : "oscuro")}>
    <Sun className="hidden dark:block" /><Moon className="dark:hidden" />
  </button>;
}

export function SelectorTema({ className }: { className?: string }) {
  const [tema, setTema] = useState<Tema>("sistema");
  useEffect(() => {
    const actualizar = () => setTema(leerTema());
    actualizar();
    window.addEventListener("zamorapp-apariencia", actualizar);
    return () => window.removeEventListener("zamorapp-apariencia", actualizar);
  }, []);

  return (
    <div role="radiogroup" aria-label="Tema" className={cn("grid grid-cols-3 gap-1 rounded-lg bg-muted p-1", className)}>
      {OPCIONES.map(({ valor, titulo, icono: Icono }) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={tema === valor}
          onClick={(e) => {
            e.preventDefault();
            setTema(valor);
            aplicarTema(valor);
          }}
          className={cn(
            "flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-md px-0.5 py-2 text-xs font-medium transition-colors",
            tema === valor ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icono className="size-3.5" /> {titulo}
        </button>
      ))}
    </div>
  );
}

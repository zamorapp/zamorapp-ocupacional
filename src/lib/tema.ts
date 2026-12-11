// Tema claro / oscuro / según el sistema. Se guarda por dispositivo (preferencia visual, no dato clínico).
export type Tema = "claro" | "oscuro" | "sistema";
export const CLAVE_TEMA = "zamorapp-tema";

// Se ejecuta antes de pintar la página para no mostrar un destello claro en modo oscuro.
export const SCRIPT_TEMA = `(function(){var t;try{t=localStorage.getItem('${CLAVE_TEMA}')}catch(e){}var o=t==='oscuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',o)})();`;

let temporal: Tema | undefined;
export function leerTema(): Tema {
  if (temporal) return temporal;
  try {
    const t = localStorage.getItem(CLAVE_TEMA);
    return t === "claro" || t === "oscuro" ? t : "sistema";
  } catch {
    return "sistema";
  }
}

export function mostrarTema(tema: Tema) {
  const oscuro = tema === "oscuro" || (tema === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", oscuro);
  window.dispatchEvent(new Event("zamorapp-apariencia"));
}

export function aplicarTema(tema: Tema) {
  try {
    localStorage.setItem(CLAVE_TEMA, tema);
    temporal = undefined;
  } catch {
    temporal = tema;
  }
  mostrarTema(tema);
}

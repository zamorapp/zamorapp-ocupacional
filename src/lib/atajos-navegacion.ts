// La tecla Retroceso debe seguir editando texto y no descartar formularios.
type Tecla = Pick<KeyboardEvent, "key" | "repeat" | "isComposing" | "defaultPrevented" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey">;
export function direccionTeclado(e: Tecla) {
  if (e.repeat || e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey) return 0;
  if (e.key === "Backspace" && !e.altKey) return e.shiftKey ? 1 : -1;
  if (e.altKey && !e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return e.key === "ArrowLeft" ? -1 : 1;
  return 0;
}

export function pasoPorTecla(e: KeyboardEvent) {
  const direccion = direccionTeclado(e);
  if (!direccion || !window.getSelection()?.isCollapsed) return 0;
  if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open], [data-radix-popper-content-wrapper]')) return 0;
  const editable = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="spinbutton"], [role="slider"], [role="searchbox"], [role="grid"], canvas';
  if (e.composedPath().some(n => n instanceof Element && n.matches(editable))) return 0;
  return direccion;
}

type Historial = { currentEntry: { index: number } | null; entries(): { url: string | null }[] };
export function destinoInterno(historial: Historial | undefined, direccion: number, origen: string) {
  if (!historial?.currentEntry || Math.abs(direccion) !== 1) return false;
  const url = historial.entries()[historial.currentEntry.index + direccion]?.url;
  if (!url) return false;
  try { return new URL(url).origin === origen; } catch { return false; }
}

export function hayDestinoInterno(direccion: number) {
  const actual = window as Window & { navigation?: Historial };
  return destinoInterno(actual.navigation, direccion, window.location.origin);
}

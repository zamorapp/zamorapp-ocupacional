import type { ReactNode } from "react";
import { ChevronDown, Settings2 } from "lucide-react";

export function PanelAdministracion({ children, abrir }: { children: ReactNode; abrir?: boolean }) {
  return (
    <details id="administracion" open={abrir || undefined} className="group scroll-mt-24 rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-4 font-medium focus-visible:outline-2 focus-visible:outline-ring">
        <Settings2 className="size-4 text-muted-foreground" /> Administración
        <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t p-4">{children}</div>
    </details>
  );
}

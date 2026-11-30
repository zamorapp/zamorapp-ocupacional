"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ImprimirIndicadores() {
  return <Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}><Printer /> Imprimir / Guardar PDF</Button>;
}

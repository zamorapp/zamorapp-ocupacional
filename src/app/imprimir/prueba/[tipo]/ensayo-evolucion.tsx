"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { examenDeDocumento } from "@/lib/consentimiento-informe";
import { FirmaEnDocumento } from "@/components/firma/documento";
import { bloqueConsentimiento } from "@/components/firma/consulta";
import type { DatosDocumento } from "@/lib/documentos";
import { BarraImpresion } from "../../barra";

// Banco de impresión local. Nada se guarda. Solo se usa tinta sintética.
export function EnsayoEvolucion({ d, children, integrado, anexos }: { d: DatosDocumento; children: ReactNode; integrado?: boolean; anexos?: { tipo: string; titulo: string }[] }) {
  const [imagen, cambiar] = useState("");
  useEffect(() => {
    if (integrado) return;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.strokeStyle = "#003f7b";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(70, 31);
    g.lineTo(158, 31);
    g.lineTo(70, 92);
    g.lineTo(158, 92);
    g.stroke();
    const texto = ["PERSONA FICTICIA · Consulta de demostración", "Profesional de prueba",
      "Finalidad de la consulta y qué se hará", "Revaloración de prueba.",
      "Beneficios, riesgos y molestias previsibles", "Se explicó el alcance del examen.",
      "Alternativas y consecuencias de no realizar la consulta", "Explicadas con información ficticia.",
      "Uso de la información y destinatarios autorizados", "Demostración sin envío a terceros.",
      "Pude hacer preguntas y recibí respuestas que comprendo. Entiendo que puedo negarme o retirar mi consentimiento. Acepto voluntariamente la consulta descrita.",
      "Esta autorización se limita a lo explicado. No incluye procedimientos adicionales ni la entrega de mi historia clínica a la empresa."].join("\n");
    void bloqueConsentimiento(texto,{ imagen: c.toDataURL(), numero:"000000", resumen:"0".repeat(64), instante: Date.parse("2026-12-14T09:00:00-04:00") },d.datos.id)
      .then(file => { const reader = new FileReader(); reader.onload = () => cambiar(String(reader.result)); reader.readAsDataURL(file); });
  }, [d.datos.id, integrado]);
  useEffect(() => {
    const img = document.querySelector<HTMLImageElement>("[data-consentimiento] img");
    if (img && imagen) img.src = imagen;
  }, [imagen]);
  if (!imagen && !integrado) return <p>Preparando la prueba…</p>;
  return <div>
    {anexos && <BarraImpresion volver="/imprimir/prueba/conjunto?clinica=1" titulo={`Informe médico · ${d.trabajador.nombre}`} anexosFirma={anexos} />}
    <div id="panel-fotos" className="mx-auto max-w-[216mm] print:hidden" />
    <FirmaEnDocumento examen={examenDeDocumento(d)} consulta={d.datos.id} tipo="informe" revision={d.datos.revision} org="" trabajador={d.trabajador.id} anexos={anexos}
      nombre={d.trabajador.nombre} fecha={d.datos.fecha} titulo="Informe médico"/>
    {children}
  </div>;
}

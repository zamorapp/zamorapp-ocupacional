import { redirect } from "next/navigation";

// Compatibilidad con favoritos y avisos antiguos. No consultar el archivo fiscal.
export default function VolverAlPortal() {
  redirect("/portal");
}

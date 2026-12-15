import { telefonoTrabajador } from "@/lib/whatsapp-trabajador";

// SAME guarda «celular / casa». N/A ocupa una sola posición aunque incluya una barra.
// Conservamos la numeración de la ficha incluso si el primer espacio no tiene teléfono.
function campos(telefono: string | null | undefined) {
  return (telefono ?? "")
    .replace(/(^|[,;/])\s*N\/A\s*(?=[,;/]|$)/gi, "$1")
    .split(/[,;/]/)
    .map(c => /^(?:NA|NULL)$/i.test(c.trim()) ? "" : c.trim());
}

export function telefonosCita(telefono: string | null | undefined) {
  return campos(telefono).flatMap((campo, i) => {
    const numero = telefonoTrabajador(campo);
    return numero ? [{ posicion: i + 1, numero }] : [];
  });
}

// Un dato ilegible también puede pertenecer al trabajador. Corregirlo desde la ficha.
export function fichaSinTelefono(telefono: string | null) {
  return telefono === null || (typeof telefono === "string" && campos(telefono).every(c => !c));
}

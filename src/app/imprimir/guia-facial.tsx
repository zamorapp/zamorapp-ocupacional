import Image from "next/image";

const gestos = [
  ["Sonrisa suave", "Sonría apenas, con los labios juntos. Mantenga los ojos relajados. Deje que la boca vuelva al reposo.", "Las comisuras suben un poco."],
  ["Labios en «u»", "Redondee los labios como si dijera «u». Haga un círculo pequeño, sin soplar. Después relaje la boca.", "Los ojos permanecen abiertos."],
  ["Cierre suave de ojos", "Baje los párpados despacio, como si fuera a dormir. Llegue solo hasta donde pueda sin apretar. Vuelva a abrirlos.", "La boca permanece relajada."],
];

export function GuiaFacial() {
  return <section className="break-before-page pt-3 text-[14px] leading-snug" aria-label="Guía ilustrada de movimientos faciales">
    <div className="flex justify-between border-b-2 border-doc-acento pb-2 text-[11px] font-bold tracking-widest text-doc-acento">
      <span>OCUPAVIDA · BIENESTAR</span><span>REHABILITACIÓN FACIAL</span>
    </div>
    <h2 className="mt-3 text-[26px] font-extrabold text-[#12344b]">Tres gestos para practicar con suavidad</h2>
    <div className="mt-2 mb-3 rounded-lg bg-doc-suave px-4 py-3">
      <strong className="text-doc-acento">Antes de empezar</strong>
      <p>Practique solo los gestos indicados por su terapeuta, cuando ya haya recuperado movimientos pequeños y estables. Si aún no hay movimiento, relaje la cara y siga el plan de cuidado del ojo.</p>
    </div>
    {gestos.map(([titulo, pasos, pista], i) =>
      <div key={titulo} className="mb-3 grid grid-cols-1 break-inside-avoid items-center gap-3 rounded-xl border border-doc-linea p-3 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-[17px] font-bold text-[#12344b]">
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-doc-acento text-[14px] text-white">{i+1}</span>{titulo}
          </h3>
          <p>{pasos}</p>
          <p className="mt-2 font-semibold text-doc-acento">{pista}</p>
        </div>
        <div className="relative flex justify-center">
          {["Reposo",titulo].map((etiqueta, j) =>
            <figure key={etiqueta} className="w-1/2 max-w-[150px] text-center">
              <div className="relative aspect-square overflow-hidden">
                <Image unoptimized loading="eager" src="/gestos-faciales.png" width={1024} height={1536}
                  alt={j ? titulo + ". " + pista : "Cara en reposo con los ojos abiertos"}
                  style={{position:"absolute",width:"200%",maxWidth:"none",height:"300%",left:j?"-100%":"0",top:(-100*i)+"%"}} />
              </div>
              <figcaption className="mt-1 text-[11px] font-bold text-doc-acento">{etiqueta}</figcaption>
            </figure>)}
          <span aria-hidden className="absolute top-[35%] left-1/2 -translate-x-1/2 text-[23px] font-bold text-doc-acento">→</span>
        </div>
      </div>)}
    <div className="rounded-lg border-l-4 border-[#af381d] bg-[#fff3ed] px-4 py-2">
      <strong className="text-[#98321b]">Cuándo detenerse</strong>
      <p>Si al sonreír se cierra un ojo o al parpadear se mueve la boca, pare y consulte a su terapeuta. Evite forzar el gesto para igualar ambos lados.</p>
    </div>
    <p className="mt-2 text-[11px] text-doc-tenue">Fuentes · <a className="underline" href="https://www.facialpalsy.org.uk/support/patient-guides/delayed-recovery/">Facial Palsy UK, recuperación del movimiento</a> · <a className="underline" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9682287/">Consenso internacional sobre sincinesias faciales</a></p>
  </section>;
}

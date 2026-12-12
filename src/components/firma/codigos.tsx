"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { Camera, ImagePlus } from "lucide-react";

export function CodigoFirma({ valor }: { valor: string }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (lienzo.current) QRCode.toCanvas(lienzo.current, valor, { errorCorrectionLevel: "M", margin: 4, scale: 8, color: { dark: "#061a30" } }).catch(() => setFallo(true));
  }, [valor]);
  return fallo ? <p role="alert">No se pudo preparar el código. Vuelve a intentarlo.</p> :
    <canvas ref={lienzo} data-qr="presencial" aria-label="Código QR de un solo uso" className="mx-auto aspect-square !h-auto !w-full max-w-[min(100%,54vh,405px)] rounded-xl" />;
}

export function LectorQR({ posterior = false, recibir }: { posterior?: boolean; recibir: (s: string) => Promise<void> }) {
  const video = useRef<HTMLVideoElement>(null);
  const [activo, activar] = useState(false);
  const [error, aviso] = useState("");
  const [ocupado, ocupar] = useState(false);
  const ultimo = useRef(recibir);
  useEffect(() => { ultimo.current = recibir; }, [recibir]);

  function detectar(imagen: CanvasImageSource, w: number, h: number) {
    if (!w || !h) return;
    const c = document.createElement("canvas");
    const escala = Math.min(1, 1152 / Math.max(w,h));
    c.width = Math.round(w*escala); c.height = Math.round(h*escala);
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(imagen,0,0,c.width,c.height);
    return jsQR(g.getImageData(0,0,c.width,c.height).data, c.width,c.height,{inversionAttempts:"dontInvert"})?.data;
  }
  async function procesar(s: string) {
    activar(false); ocupar(true); aviso("");
    try { await ultimo.current(s); }
    catch (e) { aviso(e instanceof Error ? e.message : "QR no válido."); }
    finally { ocupar(false); }
  }

  useEffect(() => {
    if (!activo) return;
    let vivo = true, timer = 0, flujo: MediaStream | undefined;
    const v = video.current!;
    const apagar = () => { flujo?.getTracks().forEach(t=>t.stop()); v.srcObject = null; };
    const pausa = () => { if (document.hidden) { apagar(); activar(false); } };
    document.addEventListener("visibilitychange",pausa);
    function leer() {
      if (!vivo) return;
      const dato = detectar(v,v.videoWidth,v.videoHeight);
      if (dato) { apagar(); void procesar(dato); }
      else timer = window.setTimeout(leer,240);
    }
    void (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:posterior ? "environment" : "user"},width:{ideal:1280}}});
        if (!vivo) { apagar(); return; }
        v.srcObject=flujo;
        await v.play();
        leer();
      } catch {
        if (vivo) { activar(false); aviso("No se pudo usar la cámara. Revisa el permiso o lee una imagen del QR."); }
      }
    })();
    return () => { vivo=false; clearTimeout(timer); apagar(); document.removeEventListener("visibilitychange",pausa); };
  },[activo, posterior]);
  return <div className="space-y-2 text-center">
    {activo && <video muted playsInline ref={video} className="mx-auto max-h-56 w-full rounded-xl bg-black object-contain" aria-label="Visor de la cámara" />}
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#006e68] px-4 font-semibold text-white" type="button" disabled={ocupado}
        onClick={()=>{aviso(""); activar(!activo);}}><Camera size={18}/>{activo?"Detener cámara":posterior?"Escanear solicitud":"Leer firma del celular"}</button>
      <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm focus-within:ring-2">
        <ImagePlus size={17}/>Leer imagen del QR
        <input type="file" className="absolute inset-0 w-full cursor-pointer opacity-0" disabled={ocupado} accept="image/png,image/jpeg,image/webp" onChange={async e=>{
          const f=e.target.files?.[0]; e.target.value=""; if(!f)return;
          activar(false);ocupar(true);
          try {
            if (f.size>8_000_000 || !/^image\/(png|jpeg|webp)$/.test(f.type)) throw Error();
            const b=await createImageBitmap(f);
            const dato=detectar(b,b.width,b.height);
            b.close();
            if (!dato) throw Error();
            await procesar(dato);
          } catch { aviso("No se reconoció el QR. Acércalo y repite la lectura."); }
          finally {ocupar(false);}
        }}/>
      </label>
    </div>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </div>;
}

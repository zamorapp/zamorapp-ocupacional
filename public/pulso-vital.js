// Pulso vital. La web y la ventana nativa usan el mismo recurso, sin bibliotecas ni vídeo.
// En Escritorio solo la puerta cambia el porcentaje. La presentación nunca demora la navegación.
(() => {
    "use strict";
    function montar() {
        const host = document.getElementById("za-pulso");
        if (!host || host.shadowRoot)
            return;
        const pc = host.hasAttribute("data-nativo");
        const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!pc) {
            if (!["/", "/login", "/panel", "/portal", "/menu", "/movil"].includes(location.pathname) || reducir || window.self !== window.top || document.visibilityState === "hidden" || location.search || location.hash)
                return;
            // Nunca tapar el contenido si el recurso llegó tarde o el usuario ya está trabajando.
            const pintado = performance.getEntriesByName("first-contentful-paint")[0];
            if ((pintado && performance.now() - pintado.startTime > 650) || (document.activeElement && document.activeElement !== document.body && document.activeElement.matches(":focus-visible")))
                return;
            try {
                if (sessionStorage.getItem("zamorapp.pulso.v1") === "1")
                    return;
                sessionStorage.setItem("zamorapp.pulso.v1", "1");
            }
            catch { /* Almacenamiento restringido. */ }
        }
        const root = host.attachShadow({ mode: "open" });
        const logo = new Image();
        let fin = false, raf = 0, timer = 0, ultimo = -40, comienzo, valorActual = -1;
        const eventos = new AbortController();
        const escuchar = (objetivo, nombre, fn) => objetivo.addEventListener(nombre, fn, { signal: eventos.signal });
        function cerrar() {
            if (fin)
                return;
            fin = true;
            eventos.abort();
            cancelAnimationFrame(raf);
            clearTimeout(timer);
            root.replaceChildren();
        }
        if (!pc) {
            timer = setTimeout(cerrar, 2700);
            escuchar(window, "pagehide", cerrar);
            escuchar(window, "keydown", cerrar);
            escuchar(window, "popstate", cerrar);
            escuchar(document, "visibilitychange", () => { if (document.hidden)
                cerrar(); });
        }
        const inicio = performance.now();
        logo.onload = () => {
            if (fin || (!pc && performance.now() - inicio > 560)) {
                cerrar();
                return;
            }
            root.innerHTML = `<style>
    :host{position:fixed;inset:0;z-index:2147483646;display:block;background:#062039;color:#e6f6fb;font:500 15px/1.35 system-ui,sans-serif;isolation:isolate}
    canvas{display:block;width:100%;height:100%}
    .estado{position:absolute;left:50%;transform:translateX(-50%);top:calc(50% + clamp(62px,11vh,110px));width:min(78vw,360px)}
    .via{height:5px;background:#ffffff26;border-radius:8px;overflow:hidden}
    .via i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#079d95,#3decd5,#b2fff7);border-radius:8px;transition:width .18s ease-out}
    .via.espera i{width:35%;animation:espera 1.15s ease-in-out infinite alternate}
    @keyframes espera{from{transform:translateX(-45%)}to{transform:translateX(230%)}}
    .linea{display:flex;justify-content:space-between;gap:14px;margin-top:13px;font-size:14px}
    b{color:#9afdec;font-variant-numeric:tabular-nums;white-space:nowrap}
    button{position:absolute;bottom:max(24px,env(safe-area-inset-bottom));right:5%;font:inherit;color:white;background:#05182c66;border:1px solid #ffffff60;min-height:42px;padding:8px 17px;border-radius:10px;cursor:pointer}
    @media(prefers-reduced-motion:reduce){.via i,.via.espera i{animation:none;transition:none}}
    @media print{:host{display:none}}
   </style><canvas aria-hidden="true"></canvas><div class="estado"><div class="via espera" role="progressbar" aria-label="Abriendo ZamorApp" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="linea" role="status"><span>Abriendo ZamorApp…</span><b></b></div></div>`;
            const c = root.querySelector("canvas"), via = root.querySelector(".via");
            if (!pc) {
                const omitir = document.createElement("button");
                omitir.type = "button";
                omitir.textContent = "Omitir";
                root.append(omitir);
                escuchar(host, "click", cerrar);
            }
            else {
                const actualizar = () => {
                    const n = Number(host.dataset.pct);
                    if (!Number.isFinite(n) || n < valorActual)
                        return;
                    valorActual = n;
                    via.classList.remove("espera");
                    via.setAttribute("aria-valuenow", String(n));
                    via.firstElementChild.style.width = n + "%";
                    root.querySelector("b").textContent = n + " %";
                    root.querySelector("span").textContent = host.dataset.paso || "Abriendo ZamorApp…";
                };
                escuchar(host, "avance", actualizar);
                actualizar();
            }
            const duracion = pc ? 2350 : 1950;
            function vista(t) {
                if (fin)
                    return;
                if (comienzo === undefined)
                    comienzo = t;
                const p = reducir ? 1 : Math.min(1, (t - comienzo) / duracion);
                if (p >= 1 || t - ultimo >= 32) {
                    ultimo = t;
                    const factor = Math.min(devicePixelRatio || 1, 1.6, 1440 / innerWidth, 1080 / innerHeight);
                    const w = Math.max(1, Math.round(innerWidth * factor)), h = Math.max(1, Math.round(innerHeight * factor));
                    if (c.width !== w || c.height !== h) {
                        c.width = w;
                        c.height = h;
                    }
                    try {
                        dibujar(c, logo, p);
                    }
                    catch {
                        cerrar();
                        return;
                    }
                }
                if (p < 1)
                    raf = requestAnimationFrame(vista);
                else if (!pc)
                    cerrar();
            }
            escuchar(window, "resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(vista); });
            raf = requestAnimationFrame(vista);
        };
        logo.onerror = cerrar;
        logo.src = pc ? "zamorapp-marca.png" : "/zamorapp-marca.png";
    }
    if (document.getElementById("za-pulso"))
        montar();
    else if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", montar, { once: true });
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - Math.pow(1 - clamp(x), 3);
    const TAU = 2 * Math.PI;
    function dibujar(c, logo, p) {
        const g = c.getContext('2d', { alpha: false }), w = c.width, h = c.height;
        const s = Math.min(w / (w / h < .84 ? 750 : 1200), h / 675), W = w / s, H = h / s;
        g.setTransform(s, 0, 0, s, w / 2, h / 2);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
        const teal = '65,251,230', blue = '70,161,255', amber = '255,142,66', paper = '228,254,255', aqua = '22,218,207';
        const grad = g.createLinearGradient(-W * .45, -H * .5, W * .35, H * .6);
        const palette = ['#041629', '#073044', '#02182b'];
        palette.forEach((col, i) => grad.addColorStop(i / 2, col));
        g.fillStyle = grad;
        g.fillRect(-W / 2 - 1, -H / 2 - 1, W + 2, H + 2);
        function rgba(col, a) { return 'rgba(' + col + ',' + clamp(a) + ')'; }
        function glow(x, y, rx, ry, co, a) { if (a < .002 || rx < .1 || ry < .1)
            return; g.save(); g.translate(x, y); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgba(co, a)); gr.addColorStop(.32, rgba(co, a * .46)); gr.addColorStop(1, rgba(co, 0)); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }
        function line(x1, y1, x2, y2, co, a, l = 1) { g.strokeStyle = rgba(co, a); g.lineWidth = l; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
        function dot(x, y, r, col, alpha) { if (r <= 0)
            return; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = rgba(col, alpha); g.fill(); }
        function flare(x, y, r, col, a, rot = 0) {
            if (a <= .01)
                return;
            g.save();
            g.translate(x, y);
            g.rotate(rot);
            g.globalCompositeOperation = 'lighter';
            glow(0, 0, r * 1.9, r * 1.7, col, .11 * a);
            glow(0, 0, r * .67, r * .67, col, .29 * a);
            glow(0, 0, r * 1.9, r * .065, col, .54 * a);
            glow(0, 0, r * .06, r * .95, col, .64 * a);
            for (let i = 0; i < 4; i++) {
                g.rotate(Math.PI * .5);
                const len = r * (i % 2 ? 1 : .69);
                const d = g.createLinearGradient(0, 0, len, 0);
                d.addColorStop(0, rgba(paper, .95 * a));
                d.addColorStop(1, rgba(col, 0));
                g.fillStyle = d;
                g.beginPath();
                g.moveTo(0, -r * .062);
                g.quadraticCurveTo(r * .055, -.5, len, 0);
                g.quadraticCurveTo(r * .055, .5, 0, r * .062);
                g.fill();
            }
            dot(0, 0, r * .065, paper, a * .95);
            g.restore();
        }
        const clock = p * 3.25;
        const cy = -35, sz = 362;
        glow(-W * .4, -H * .44, 610, 540, aqua, .08);
        glow(W * .42, H * .43, 610, 420, blue, .105);
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = -48; i <= 48; i++) {
            let n = i * 32;
            line(n, -H * .5, n, H * .5, teal, .028, 1);
            line(-W * .5, n, W * .5, n, teal, .028, 1);
        }
        for (let ix = -12; ix <= 12; ix++)
            for (let iy = -10; iy <= 10; iy++)
                dot(ix * 96, iy * 96, 1.3, teal, .105);
        glow(-70, -24, 450, 145, teal, .05 + .055 * Math.sin(Math.PI * p));
        for (let i = 0; i < 68; i++) {
            const a1 = (Math.sin(i * 371.9 + 23) * 12683.33) % 1, b1 = (Math.cos(i * 786.27 + 4) * 475.27) % 1;
            const x = a1 * W * .54 + Math.sin(i + clock * .6) * 10, y = b1 * H * .54 - 12 * clock * (.3 + i % 4 / 6);
            if (Math.abs(x) < 206 && y > -138 && y < 143)
                continue;
            dot(x, y, .6 + (i % 4) * .27, i % 9 === 0 ? amber : teal, (.13 + .11 * Math.sin(i * 27 + p * 4)) * .59);
        }
        g.restore();
        const trace = [[-W * .54, 0], [-366, 0], [-341, -7], [-319, 0], [-289, 0], [-287, -24], [-273, 17], [-251, -90], [-229, 65], [-206, -17], [-189, 0], [188, 0], [206, -17], [226, 19], [246, -73], [270, 40], [293, -13], [314, 0], [331, 0], [350, -7], [371, 0], [W * .54, 0]];
        const x = -W * .55 + W * 1.11 * ease(p / .89);
        const tail = (1 - ease((p - .65) / .3)) * .68 + .26;
        let yy = 0;
        g.save();
        g.translate(0, cy);
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.globalCompositeOperation = 'lighter';
        for (let i = 1; i < trace.length; i++) {
            let [x0, y0] = trace[i - 1], [x1, y1] = trace[i];
            if (x0 > x)
                break;
            const end = Math.min(x, x1);
            yy = y0 + (y1 - y0) * (end - x0) / (x1 - x0);
            let alpha = tail * (Math.abs((x0 + x1) / 2) < 156 ? 1 - ease((p - .18) / .15) : 1);
            for (const [r, o] of [[12, .045], [5, .12], [1.9, .85]])
                line(x0, y0, end, yy, teal, o * alpha, r);
        }
        if (x < W * .49)
            flare(x, yy, 30, teal, 1);
        g.restore();
        // Las tres piezas y el punto son los trazos de icono.svg. El nombre se revela por grupos.
        const sy = cy, u = sz / 264, x0 = -sz / 2, cambio = ease((p - .235) / .195), zoom = 1 + .26 * (1 - cambio);
        const sx = (x0 + 36 * u) * cambio;
        const piezas = [
            ['M2 30Q2 17 13 17H32L40 26 32 33 28 28H8Q4 28 2 30Z', -25, -13, 0],
            ['M33 24L5 49C-1 55 3 61 9 61H35Q45 61 47 50H19L39 32Z', -12, 25, .056],
            ['M20 46L46 21Q50 17 56 17H63L44 39Q38 46 29 46Z', 24, 12, .105],
            ['M54.3 10a8.3 8.3 0 1 1 -16.6 0a8.3 8.3 0 1 1 16.6 0', 8, -24, .156]
        ];
        g.save();
        g.translate(sx, sy);
        g.scale(u * zoom, u * zoom);
        g.translate(-32, -31);
        for (let j = 0; j < piezas.length; j++) {
            const [path, dx, dy, beg] = piezas[j], k = out((p - beg) / .157);
            g.save();
            g.globalAlpha = ease((p - beg) / .09);
            g.translate(dx * (1 - k), dy * (1 - k));
            const fl = g.createLinearGradient(20, 45, 61, 17);
            fl.addColorStop(0, '#e34924');
            fl.addColorStop(.57, '#ff6a20');
            fl.addColorStop(1, '#ff8e00');
            g.fillStyle = j === 2 ? fl : j === 3 ? '#00cbb9' : '#fafafa';
            g.fill(new Path2D(path));
            g.restore();
        }
        g.restore();
        const blink = (center, span) => Math.exp(-(((p - center) / span) ** 2));
        flare(sx + 14 * u * zoom, sy - 21 * u * zoom, 33, teal, blink(.295, .047), .12);
        const zamor = ease((p - .355) / .232), app = ease((p - .565) / .192);
        function palabra(origen, ancho, k) {
            if (k <= 0)
                return;
            g.save();
            const x = x0 + origen * u, y = sy - 33 * u;
            g.globalCompositeOperation = 'lighten';
            g.globalAlpha = clamp(k * 2.4);
            g.beginPath();
            g.rect(x - 1, y + (1 - k) * 66 * u, ancho * u + 2, 66 * u * k + 1);
            g.clip();
            g.drawImage(logo, origen, 0, ancho, 66, x, y + 13 * (1 - k), ancho * u, 66 * u);
            g.restore();
        }
        palabra(70, 115, zamor);
        palabra(185, 77, app);
        flare(104, cy - 23, 30, amber, blink(.76, .06), .01);
        glow(0, cy + 56, 177, 1.3, teal, .28 * ease(p / .45));
    }
})();

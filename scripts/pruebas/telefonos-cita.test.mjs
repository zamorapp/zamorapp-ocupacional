import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

// Datos sintéticos. No hay navegador ni conexiones a WhatsApp o a la base.
function cargar(ruta, deps = {}) {
  const codigo = readFileSync(new URL("../../src/" + ruta, import.meta.url), "utf8");
  const js = ts.transpileModule(codigo, {
    fileName: ruta,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const modulo = {};
  Function("exports", "require", js)(modulo, k => deps[k] ?? {});
  return modulo;
}

const wa = cargar("lib/whatsapp-trabajador.ts");
const tel = cargar("lib/telefonos-cita.ts", { "@/lib/whatsapp-trabajador": wa });
const deps = { "@/lib/whatsapp-trabajador": wa, "@/lib/telefonos-cita": tel };
const base = "app/(app)/atencion/";
const primero = "0414-0000000";
const segundo = "+58 412 000 0000";
const ambos = primero + " / " + segundo;
const t1 = { posicion: 1, numero: "584140000000" };
const t2 = { posicion: 2, numero: "584120000000" };

test("SAME conserva la posición aunque falte el primer número y N/A sea un solo marcador", () => {
  for (const vacio of ["", "  ", "NA", "n/a", "NULL", " N/A "]) {
    assert.deepEqual(tel.telefonosCita(vacio + " / " + segundo), [t2]);
    assert.deepEqual(tel.telefonosCita(primero + " / " + vacio), [t1]);
    assert.ok(tel.fichaSinTelefono(vacio + " / N/A"));
  }
  assert.deepEqual(tel.telefonosCita(ambos), [t1, t2]);
  assert.deepEqual(tel.telefonosCita(primero + ";" + segundo), [t1, t2]);
  assert.deepEqual(tel.telefonosCita("N/A,N/A," + segundo), [{ ...t2, posicion: 3 }]);
  assert.deepEqual(tel.telefonosCita(primero + "/" + primero), [t1, { ...t1, posicion: 2 }]);
  assert.deepEqual(tel.telefonosCita(primero + " ext 2"), []);
  for (const dato of ["N/A pendiente", "NA123", "NULL0", "N / A", "dato / NULL", ambos]) {
    assert.equal(tel.fichaSinTelefono(dato), false);
  }
});

function vista(telefono, variante = "icono") {
  const estado = [];
  let i;
  const nodo = (tipo, props) => ({ tipo, props });
  const { BotonWhatsAppCita } = cargar(base + "whatsapp-cita.tsx", {
    ...deps,
    react: {
      useState(valor) {
        const indice = i++;
        if (!(indice in estado)) estado[indice] = valor;
        return [estado[indice], siguiente => { estado[indice] = siguiente; }];
      },
      useTransition: () => [false, f => f()],
      useId: () => "campo",
    },
    "react/jsx-runtime": { jsx: nodo, jsxs: nodo, Fragment: "fragmento" },
    "next/navigation": { useRouter: () => ({}) },
    "@/components/ui/button": { Button: "button" },
    "@/components/ui/dialog": { Dialog: "dialog" },
  });
  return () => {
    i = 0;
    const elementos = [];
    function visitar(n) {
      if (Array.isArray(n)) return n.forEach(visitar);
      if (!n?.props) return;
      if (typeof n.tipo === "function") return visitar(n.tipo(n.props));
      if (n.tipo === "dialog" && !n.props.open) return;
      elementos.push(n);
      visitar(n.props.children);
    }
    visitar(BotonWhatsAppCita({ telefono, variante, paciente: "Prueba", texto: "Cita ficticia", titulo: "Cita" }));
    estado.length = i;
    return tipo => elementos.filter(n => n.tipo === tipo).map(n => n.props);
  };
}

test("Agenda y Por confirmar exigen elegir y volver a elegir tras cerrar", () => {
  for (const variante of ["icono", "boton"]) {
    const render = vista(ambos, variante);
    assert.deepEqual(render()("a"), []);
    render()("button")[0].onClick();
    assert.deepEqual(render()("input").map(n => n.checked), [false, false]);
    assert.deepEqual(render()("a"), []);
    assert.equal(render()("button").at(-1).disabled, true);
    for (const opcion of [t2, t1]) {
      render()("input")[opcion.posicion - 1].onChange();
      const enlaces = render()("a");
      assert.equal(enlaces.length, 1);
      assert.equal(enlaces[0].href, "https://wa.me/" + opcion.numero + "?text=Cita%20ficticia");
      assert.equal(enlaces[0].target, "_blank");
    }
    render()("button").at(-2).onClick(); // Cancelar.
    render()("button")[0].onClick();
    assert.deepEqual(render()("a"), []);
    assert.deepEqual(render()("input").map(n => n.checked), [false, false]);
  }
});

test("Un teléfono abre su chat y la edición rápida solo ofrece guardar en una ficha vacía", () => {
  for (const numero of [segundo, "N/A / " + segundo, segundo + " / NULL"]) {
    const ver = vista(numero)();
    assert.equal(ver("a")[0].href, "https://wa.me/" + t2.numero + "?text=Cita%20ficticia");
    assert.equal(ver("dialog").length, 0);
  }
  for (const dato of [null, "NA / NULL", "incompleto / N/A"]) {
    const render = vista(dato);
    render()("button")[0].onClick();
    assert.equal(render()("button").some(n => n.type === "submit"), dato !== "incompleto / N/A");
    assert.deepEqual(render()("a"), []);
  }
});

const id = "00000000-0000-4000-8000-000000000001";
function banco(telefono, sesion = {}) {
  const ficha = { id, org_id: "organizacion", telefono };
  const db = {
    from(tabla) {
      assert.equal(tabla, "trabajadores");
      const filtros = {};
      let cambios;
      return {
        update(fila) { cambios = fila; return this; },
        eq(k, v) { filtros[k] = v; return this; },
        is(k, v) { assert.equal(v, null); return this.eq(k, v); },
        async select(columnas) {
          assert.equal(columnas, "id");
          assert.deepEqual(Object.keys(filtros).sort(), ["id", "org_id", "telefono"]);
          if (Object.keys(filtros).some(k => filtros[k] !== ficha[k])) return { data: [] };
          Object.assign(ficha, cambios);
          return { data: [{ id }] };
        },
      };
    },
  };
  const acciones = cargar(base + "telefono-acciones.ts", {
    ...deps,
    "@/lib/candados": cargar("lib/candados.ts"),
    "@/lib/supabase/server": { crearClienteServidor: async () => db },
    "@/lib/sesion": { obtenerSesion: async () => ({ rol: "medico", orgId: "organizacion", ...sesion }) },
    "next/cache": { revalidatePath() {} },
  });
  return { ficha, guardar: (anterior, nuevo = primero) => acciones.guardarTelefonoTrabajador(id, nuevo, anterior) };
}

test("No sobrescribe un número anterior ni otro añadido mientras la agenda estaba abierta", async () => {
  for (const dato of [null, "", "N/A / NULL"]) {
    const b = banco(dato);
    assert.equal((await b.guardar(dato, ambos)).ok, false);
    assert.equal((await b.guardar(dato)).ok, true);
    assert.equal((await b.guardar(dato, segundo)).ok, false);
    assert.equal(b.ficha.telefono, primero);
  }
  for (const dato of [ambos, "N/A / " + segundo, "parcial"]) {
    const b = banco(dato);
    assert.equal((await b.guardar(dato)).ok, false);
    assert.equal((await b.guardar(null)).ok, false);
    assert.equal(b.ficha.telefono, dato);
  }
});

test("Demo, empresa ajena, RR. HH. y Enfermería sin permiso de registro no guardan", async () => {
  for (const sesion of [{ demo: true }, { orgId: "otra" }, { rol: "gerente_empresa" },
    { rol: "enfermeria", estadoActividades: { habilitadas: ["citas"] } }]) {
    const b = banco(null, sesion);
    assert.equal((await b.guardar(null)).ok, false);
    assert.equal(b.ficha.telefono, null);
  }
});

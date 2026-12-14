import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const jiti = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { esTitularDeOrganizacion, rutaPermitidaPorRol: permite } = await jiti.import("../../src/lib/acceso-enfermeria.ts");
const { gruposDeBotones } = await jiti.import("../../src/lib/menu-botones.ts");
const { buscarSecciones } = await jiti.import("../../src/lib/atajos.ts");
const { esRolEmpresa, ETIQUETA_ROL } = await jiti.import("../../src/lib/sesion-roles.ts");

const internas = ["/movil", "/facturacion", "/facturacion/nuevo", "/facturacion?tab=precios", "/configuracion", "/configuracion/usuarios", "/configuracion/usuarios/colaboradores", "/configuracion/auditoria", "/configuracion/agentes", "/configuracion/equipos", "/configuracion/respaldo", "/configuracion/horario", "/empresas", "/imprimir/factura/id", "/imprimir/cobro/id", "/imprimir/prestacion-servicios/id", "/imprimir/colaborador/id", "/envios", "/reportes/relacion", "/reportes/relacion/excel", "/imprimir/reporte/atendidos", "/supervision", "/conflictos", "/actividad-rrhh", "/pacientes/importar"];
test("La marca depende de la identidad autenticada y el vínculo de la organización, no del nombre o el cargo", () => {
  const m = { rol: "administrador", organizaciones: { titular_administrativo_id: "persona-a" } };
  assert.equal(esTitularDeOrganizacion("persona-a", m),true);
  assert.equal(esTitularDeOrganizacion("persona-a", {...m,rol:"gerente_medico"}),true);
  assert.equal(esTitularDeOrganizacion("persona-b", m),false);
  assert.equal(esTitularDeOrganizacion("persona-a", {...m,organizaciones:null}),false);
  assert.equal(esTitularDeOrganizacion("persona-a", null),false);
  for (const rol of ["enfermeria","gerente_empresa","recepcion","medico",null]) {
    assert.equal(esTitularDeOrganizacion("persona-a", {...m,rol}),false);
    assert.equal(permite(rol,"/configuracion/usuarios",true),false);
  }
});
test("La administración queda cerrada por defecto incluso con cargos de gerencia y administración", () => {
  for (const rol of [...Object.keys(ETIQUETA_ROL),null,"desconocido"]) {
    for(const href of internas) assert.equal(permite(rol,href),false,rol+" "+href);
  }
  for(const href of internas) assert.ok(permite("administrador",href,true),href);
  for (const ruta of ["//otro", "/configuracion/ingreso/usuarios", "/portal/facturas", "/pacientes/%2E%2E/facturacion", "/imprimir/factura%2Fx", "/pacientes/%2Ffacturacion", "/pacientes/%"]) {
    for(const rol of ["enfermeria","gerente_empresa","medico"]) assert.ok(!permite(rol,ruta),ruta);
  }
});
test("Menús, atajos, extras de Windows y búsqueda no delegan gestión", () => {
  for (const rol of Object.keys(ETIQUETA_ROL)) {
    const opciones = { rol, portal: esRolEmpresa(rol), clinico: !esRolEmpresa(rol) };
    const grupos = gruposDeBotones(opciones,[{href:"/conflictos",titulo:"Conflictos y rechazados"}]);
    const botones = grupos.flatMap(g=>g.botones);
    assert.ok(botones.length>0,rol);
    for(const a of [...botones, ...botones.flatMap(b=>b.atajos),...["facturación","usuarios","configuración","cobrar","precios","respaldos","gerencia",""].flatMap(q=>buscarSecciones(q,opciones,999))]){
      assert.equal(permite(rol,a.href),true,rol+" "+a.href);
      assert.ok(!internas.includes(a.href),rol+" "+a.href);
    }
    assert.doesNotMatch(JSON.stringify(grupos), /facturación|tarifas|usuarios y roles|notas? de cobro|respaldos/i);
  }
});
test("La operación de Enfermería y el seguimiento laboral de cada portal permanecen separados",()=>{
  for(const ruta of ["/enfermeria","/atencion","/pacientes","/reportes/tension","/imprimir/reporte/enfermeria","/configuracion/perfil#avisos-celular","/configuracion/ingreso"]) assert.ok(permite("enfermeria",ruta),ruta);
  for(const rol of Object.keys(ETIQUETA_ROL).filter(esRolEmpresa)){
    for(const ruta of ["/portal","/portal/ordenes","/imprimir/orden/id","/imprimir/relacion","/pacientes"]) assert.ok(permite(rol,ruta),rol+" "+ruta);
    for(const ruta of ["/imprimir/informe/id","/imprimir/vigilancia","/imprimir/vigilancia?para=empresa","/imprimir/historia/id","/atencion/id","/reportes/diagnosticos","/portal/facturas","/enfermeria","/documentos","/imprimir/reporte/tension"]) assert.equal(permite(rol,ruta),false,rol+" "+ruta);
  }
});
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" },
  alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const h = await jiti.import("../../src/lib/historia-clinica.ts");
const r = await jiti.import("../../src/lib/revaloracion.ts");
const arch = await jiti.import("../../src/lib/reimpresion.ts");
const { rutaPermitidaPorRol } = await jiti.import("../../src/lib/acceso-enfermeria.ts");
const { textoEvaluacion } = await jiti.import("../../src/lib/proxima-evaluacion.ts");
const { anexarPosteriores } = await jiti.import("../../src/lib/pdf-firmado.ts");
const { guardarProcedimientos } = await jiti.import("../../src/lib/procedimientos-consulta.ts");

const id = i => "00000000-0000-4000-8000-" + String(i).padStart(12,"0");
const org = id(1), empresa = id(2), persona = id(3), motivoId = id(4);
const hoy = "2026-08-02", origen = id(7), dia = "2026-08-01";
const activo = { id: id(6), fecha: hoy, hora: "10:00:00", org, empresa, trabajador:persona };
const dx = { cie10:"M54.5", descripcion:"Lumbalgia de prueba", origen:"comun", principal:true, sistema:"Ensayo" };
const c = { id:origen, org_id:org, trabajador_id:persona, empresa_id:empresa, fecha:dia, hora_inicio:"09:00:00",
  estado:"firmada", revision:1, tipo:"primera", motivo:{ nombre:"Evaluación de prueba" }, sano:false, diagnosticos:[dx],
  tratamiento:[], reposos:[], observacion_privada:"", indicaciones:"" };
const actual = { ...activo, estado:"borrador", revision:1, motivoId, diagnosticos:[], sano:false };
const motivo = { id:motivoId, nombre:"Revaloración ocupacional" };
const alerta = { consultaId:origen, estado:"pendiente", texto:textoEvaluacion(motivo), revisarAntes:hoy };

test("revaloración recupera el principal y los adicionales, sin copiar notas ni cambiar la consulta anterior", () => {
  const fuentes=r.anterioresDx([{ ...c, diagnosticos:[{ ...dx, cie10:"R51", descripcion:"Otro", principal:false }, { ...dx, nota:"Solo anterior" },dx] }],activo);
  assert.deepEqual(fuentes[0].diagnosticos.map(d => d.cie10),["M54.5","R51"]);
  const control = r.precargarDx(actual,motivo,fuentes,[],activo.hora);
  assert.equal(control.referenciaDx.id,origen);
  assert.equal(control.referenciaDx.revisada,false);
  assert.equal(control.diagnosticos[0].nota,undefined);
  control.diagnosticos[0].descripcion = "Corrección";
  assert.equal(fuentes[0].diagnosticos[0].descripcion,dx.descripcion);
  assert.equal(actual.diagnosticos.length,0);
  assert.equal(r.precargarDx(control,motivo,fuentes,[],activo.hora),control);
});
test("jamás hereda otra empresa, organización, persona, borrador, control futuro o ya modificado", () => {
  const otras=[{org_id:id(10)},{trabajador_id:id(11)},{empresa_id:id(12)},{id:activo.id},{estado:"borrador"},
    {fecha:"2026-08-03"},{fecha:hoy,hora_inicio:activo.hora},{fecha:hoy,hora_inicio:"11:00:00"}];
  assert.deepEqual(r.anterioresDx(otras.map(v=>({...c,...v})),activo),[]);
  const fuentes=r.anterioresDx([c],activo);
  for(const cambio of [{estado:"cerrada"},{estado:"firmada"},{revision:2},{sano:true},{diagnosticos:[dx]}]){
    const valor={...actual,...cambio};
    assert.equal(r.precargarDx(valor,motivo,fuentes,[],activo.hora),valor);
  }
  assert.equal(r.precargarDx(actual,{nombre:"Consulta médica general"},fuentes,[],activo.hora),actual);
  assert.equal(r.precargarDx(actual,motivo,null,[],activo.hora),actual);
  assert.ok(r.revaloracionOcupacional({codigo:"RVO"}));
  assert.ok(r.revaloracionOcupacional({nombre:"Reevaluación ocupacional"}));
});
test("se respeta la cita de origen y se deja una elección ante controles ambiguos", () => {
  const intermedia={...c,id:id(8),fecha:hoy};
  const a=r.anterioresDx([intermedia,c],activo);
  const elegir = (filas,avisos) => r.elegirOrigenDx(filas,avisos,actual.id,motivoId,hoy);
  assert.equal(elegir(a,[alerta]).id,origen);
  assert.equal(elegir(a,[]).id,intermedia.id);
  assert.equal(elegir(a,[alerta,{...alerta,consultaId:id(8)}]),null);
  assert.equal(elegir(a,[{...alerta,consultaId:id(99)}]),null);
  assert.equal(elegir(r.anterioresDx([{...intermedia,sano:true},c],activo),[]),null);
  assert.equal(elegir(r.anterioresDx([intermedia,{...intermedia,id:id(9)}],activo),[]),null);
});
test("la evolución permanece con su diagnóstico y el guardado rechaza duplicados ambiguos", () => {
  const otro={...dx,descripcion:"Otro",cie10:"R51"};
  const guardado=r.seguimientoDx([{...dx,nota:"En control"},otro],r.alRevalorar(r.anterioresDx([c],activo)[0]).referenciaDx);
  assert.deepEqual(r.leerSeguimientoDx([otro,dx],guardado).diagnosticos.map(x=>x.nota),[undefined,"En control"]);
  assert.equal(r.leerSeguimientoDx([{...dx,descripcion:"Reclasificado"}],guardado).diagnosticos[0].nota,undefined);
  assert.throws(()=>r.seguimientoDx([dx,{...dx,nota:"Duplicado"}]));
  assert.equal(r.seguimientoDx([dx]),null);
});
test("Adulto sano respeta los 18 años en la fecha de evaluación y no sustituye un diagnóstico ni un campo sin revisar", () => {
  const sana={...c,diagnosticos:[],sano:true};
  assert.deepEqual(h.sintesis(sana,"2008-08-01").dx,["Adulto sano"]);
  for(const fecha of ["2008-08-02","2020-08-01","",null,"2000-02-30","2027-08-01"]){
    const a=h.sintesis(sana,fecha);
    assert.ok(!a.dx.includes("Adulto sano"));
    assert.ok(!h.permiteConfirmarSano(a));
  }
  const vacia=h.sintesis({...sana,sano:false},"1980-05-05");
  assert.deepEqual(vacia.dx,["Sin diagnóstico registrado"]);
  assert.ok(h.permiteConfirmarSano(vacia));
  assert.ok(!h.permiteConfirmarSano(h.sintesis({...sana,estado:"borrador"},"1980-01-01")));
  assert.ok(!h.permiteConfirmarSano(h.sintesis({...c,diagnosticos:[]},"2015-10-19")));
  assert.match(h.sintesis({...c,sano:true},"1980-01-01").dx[0],/M54.5/);
  assert.ok(!h.indicesClinicos([1,1]) && !h.indicesClinicos(["1"]) && !h.indicesClinicos([-1]) && h.indicesClinicos([1,3]));
});
test("resumen y texto general conservan los hallazgos, reposo, indicaciones, procedimientos y códigos, nunca la nota privada", () => {
  const a=h.sintesis({...c,observacion_privada:guardarProcedimientos("SOLO INTERNO",["Cura","Vendaje"]),
    examen_fisico:[{nombre:"Piel",valor:"Hallazgo ficticio",normal:"Normal"}], examen_funcional:[{valor:"Normal",normal:"Normal"}],
    reposos:{desde:dia,hasta:hoy},indicaciones:"Indicación ficticia",paraclinicos:[{nombre:"Estudio 1",resultado:"Consta"}],
    seguimiento_dx:r.seguimientoDx([{...dx,nota:"Nota clínica"}])});
  const texto=h.relatoConsulta(a);
  for(const dato of ["01/08/2026","02/08/2026","M54.5","Indicación ficticia","cura y vendaje","Hallazgo ficticio","Nota clínica","Estudio 1"])assert.ok(texto.includes(dato),dato);
  assert.ok(!JSON.stringify(a).includes("SOLO INTERNO"));
  assert.equal(a.tratamiento,true);
  assert.equal(h.sintesis({...c,tratamiento:[{medicina:" "}]}).tratamiento,false);
  assert.ok(h.relatoConsulta(h.sintesis(c)).includes("No consta reposo médico"));
});
test("un período incluye más de cien consultas ordenadas, sin duplicar revisiones ni incluir borradores", () => {
  const periodo=h.leerPeriodo({modo:"general",anexo:id(8)},hoy,dia);
  const a=h.atencionesDelPeriodo([...Array.from({length:122},(_,i)=>({...c,id:id(i+100),fecha:i%2?hoy:dia})),
    {...c,estado:"borrador"},{...c,fecha:"2025-01-01"},{...c,fecha:"2026-08-03"}],periodo);
  assert.equal(a.length,122);assert.equal(a[0].fecha,dia);assert.equal(a.at(-1).fecha,hoy);
  for(const q of [{modo:"otro"},{desde:"2025-02-29"},{hasta:dia,desde:hoy},{anexo:[id(1),id(1)]},{hasta:"2027-05-03"},{sano:"si"},{anexo:"url"}]){
    assert.equal(h.leerPeriodo(q,hoy,dia),null);
  }
});
test("el ejemplar colectivo queda ligado a su propia empresa, fechas, tipo y alcance", () => {
  for(const modo of ["historia","general"]){
    const p={modo,empresa,desde:dia,hasta:hoy,total:1,anexos:2};
    const archivo={tipo_mime:"application/pdf",consulta_id:null,nombre:h.prefijoPeriodo(p)+"0123456789abcdef.pdf",descripcion:h.detallePeriodo(p)};
    assert.deepEqual(h.leerOriginalPeriodo(archivo,empresa),p);
    assert.equal(h.leerOriginalPeriodo(archivo,id(99)),null);
    assert.equal(h.leerOriginalPeriodo({...archivo,consulta_id:origen},empresa),null);
    assert.equal(h.leerOriginalPeriodo({...archivo,descripcion:"Otro"},empresa),null);
  }
});
const ruta = nombre => org + "/" + persona + "/" + id(24) + "-" + nombre.slice(-80);
const nombre = "ejemplar-informe-"+origen+"-r1-0123456789abcdef.pdf";
const pdf = { id:id(23), consulta_id:null, tipo_mime:"application/pdf", nombre, ruta:ruta(nombre),
  descripcion:"Informe médico · Ejemplar firmado por el trabajador · Revisión 1 · Informe médico · Constancia de atención médica",
  creado_en:"2026-08-01T13:05:00Z" };
const foto={id:id(29), consulta_id:origen, tipo_mime:"image/jpeg",nombre:"prueba.jpg",ruta:ruta("prueba.jpg"),creado_en:"2026-08-01T13:06:00Z"};
test("reimprimir conserva el original de la revisión firmada y separa las fotos posteriores de esa atención", () => {
  const archivos=[pdf,foto,{...foto,consulta_id:id(87)},{...foto,creado_en:"2026-08-01T13:00:00Z"},
    {...foto,nombre:"firma-presencial-acta.jpg"},{...foto,ruta:"ajena/otra/foto.jpg"}];
  const consulta=(anteriores,vista)=>arch.copiasDeConsulta(archivos,org,persona,origen,2,true,anteriores,vista);
  assert.deepEqual(consulta([],"informe"),[]);
  assert.equal(consulta([1],"informe")[0].fotos,1);
  assert.equal(consulta([1],"informe")[0].anterior,true);
  assert.equal(consulta([1],"atencion")[0].fotos,0);
  assert.deepEqual(consulta([1],"constancia"),[]);
  assert.deepEqual(arch.copiasDeConsulta(archivos,org,id(30),origen,1,true,[]),[]);
  assert.deepEqual(arch.copiasDeConsulta([{...pdf,ruta:ruta("otro.pdf")}],org,persona,origen,1,true,[]),[]);
});
test("la copia sin anexo mantiene cada byte y el PDF con fotos agrega hojas identificadas sin sustituir la firma",async()=>{
  const doc=await PDFDocument.create();doc.addPage().drawText("Prueba privada");
  const bytes=await doc.save();
  assert.deepEqual(await anexarPosteriores(bytes,dia,1,pdf.creado_en,[]),bytes);
  const { createCanvas } = await import("@napi-rs/canvas");
  const imagen={fecha:foto.creado_en,jpg:createCanvas(12,12).toBuffer("image/jpeg")};
  const nuevo=await PDFDocument.load(await anexarPosteriores(bytes,dia,1,pdf.creado_en,[imagen,imagen,imagen]));
  assert.equal(nuevo.getPageCount(),3);
  await assert.rejects(anexarPosteriores(bytes,dia,1,pdf.creado_en,[{...imagen,fecha:pdf.creado_en}]));
  doc.catalog.set(PDFName.of("Perms"),PDFString.of("protegido"));
  await assert.rejects(anexarPosteriores(await doc.save(),dia,1,pdf.creado_en,[imagen]),/protegido/);
});
test("las rutas nuevas se reservan al perfil clínico, también ante cambio de rol",()=>{
  for(const ruta of [h.rutaPeriodo(persona,"general"),arch.rutaFirmada(origen,id(12),true)]){
    for(const rol of ["medico","gerente_medico","administrador"])assert.ok(rutaPermitidaPorRol(rol,ruta));
    for(const rol of ["enfermeria","gerente_empresa","recepcion","coordinador_sst","auditor","supervisor","delegado_prevencion","trabajador",null])assert.ok(!rutaPermitidaPorRol(rol,ruta));
  }
});

test("selección no consecutiva, empates de fecha y consultas ajenas", () => {
  const filas=[c,{...c,id:id(8)},{...c,id:id(9),fecha:hoy}];
  const leer=consultas=>h.leerPeriodo({modo:"general",consultas},hoy,dia);
  assert.deepEqual(h.atencionesDelPeriodo(filas,leer([id(9),origen].join(","))).map(v=>v.id),[origen,id(9)]);
  assert.deepEqual(h.atencionesDelPeriodo(filas,leer(id(8))).map(v=>v.id),[id(8)]);
  for(const v of ["", "x", [id(8)], origen+","+origen]) assert.equal(leer(v),null);
  assert.deepEqual(h.atencionesDelPeriodo(filas,leer(origen+","+id(10))),[]);
  assert.deepEqual(h.atencionesDelPeriodo(filas,{...leer(id(9)),hasta:dia}),[]);
});

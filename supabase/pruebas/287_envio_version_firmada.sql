-- Versiones archivadas y formatos adicionales del enlace personal.
begin;
set local "request.jwt.claims" = '{"aal":"aal2"}';
set local "request.jwt.claim.sub" = '';
insert into auth.users (id, email) values
 ('28700000-0000-0000-0000-000000000001', 'medico-287@prueba.invalid'),
 ('28700000-0000-0000-0000-000000000002', 'rrhh-287@prueba.invalid');
insert into public.organizaciones (id, nombre) values
 ('28700000-0000-0000-0000-000000000100', 'Servicio ficticio');
insert into public.empresas (id, org_id, razon_social, rif) values
 ('28700000-0000-0000-0000-000000000110','28700000-0000-0000-0000-000000000100','Empresa ficticia','J-28701');
insert into public.miembros (org_id, usuario_id, rol, empresas_permitidas) values
 ('28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000001','medico',null),
 ('28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000002','gerente_empresa','{28700000-0000-0000-0000-000000000110}');
insert into public.trabajadores (id, org_id, empresa_id, cedula, nombres, apellidos, telefono) values
 ('28700000-0000-0000-0000-000000000200','28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000110','V-2877410','Paciente','Ficticio','+1 202 555 0123');
insert into clinico.consultas (id, org_id, empresa_id, trabajador_id, medico_id, estado, fecha, revision, interconsultas, paraclinicos) values
 ('28700000-0000-0000-0000-000000000301','28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000110','28700000-0000-0000-0000-000000000200','28700000-0000-0000-0000-000000000001',
  'borrador',public.hoy_caracas(),2,'[{"especialidad":"Referencia borrador","motivo":"Solo en la corrección"}]','[]'),
 ('28700000-0000-0000-0000-000000000302','28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000110','28700000-0000-0000-0000-000000000200','28700000-0000-0000-0000-000000000001',
  'firmada',public.hoy_caracas()-7,1,'[]','[]');
insert into clinico.consultas_versiones (org_id, consulta_id, revision, firmada_en, contenido, motivo, reabierta_por)
select c.org_id, c.id, 1, public.ahora(), jsonb_build_object('consulta', to_jsonb(c) || jsonb_build_object(
  'estado','firmada','revision',1,'interconsultas','[{"especialidad":"Referencia Alfa","motivo":"Caso A"},{"especialidad":"Referencia Beta","motivo":"Caso B"}]'::jsonb,
  'paraclinicos','[{"id":"prueba-a","nombre":"Examen Alfa","grupo":"Laboratorio","resultado":""},{"id":"prueba-b","nombre":"Examen Beta","grupo":"Imagen","resultado":""}]'::jsonb),
  'diagnosticos','[]'::jsonb,'aptitud',null,'reposo',null),'Corrección de prueba','28700000-0000-0000-0000-000000000001'
from clinico.consultas c where c.id='28700000-0000-0000-0000-000000000301';

set local role authenticated;
set local "request.jwt.claim.sub" = '28700000-0000-0000-0000-000000000001';
do $prueba$
declare v_version text;
begin
  foreach v_version in array array['','?version=2','?version=999','?version=texto'] loop
    begin
      insert into public.enlaces_trabajador (org_id, trabajador_id, consulta_id, documento, ruta, telefono, token_hash, enviado_por)
      values ('28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000200','28700000-0000-0000-0000-000000000301',
        'referencia','/imprimir/referencia/28700000-0000-0000-0000-000000000301' || v_version,
        '12025550123',sha256('version invalida'::bytea),auth.uid());
      raise exception 'FALLA: se aceptó una revisión sin firma';
    exception when raise_exception then
      if sqlerrm not like 'Firma la consulta%' and sqlerrm not like 'La versión solicitada no está firmada%' then raise; end if;
    end;
  end loop;
end $prueba$;
insert into public.enlaces_trabajador (org_id, trabajador_id, consulta_id, documento, ruta, telefono, token_hash, enviado_por, paquete)
select '28700000-0000-0000-0000-000000000100','28700000-0000-0000-0000-000000000200','28700000-0000-0000-0000-000000000301',
    tipo,'/imprimir/'||tipo||'/28700000-0000-0000-0000-000000000301?version=1' || case
      when tipo='orden' then '&consulta=1&items=0'
      when tipo='referencia' then '&items=1'
      else '' end,
    '12025550123',sha256(convert_to(repeat('prueba287',5)||':'||tipo,'UTF8')),auth.uid(),
    '28700000-0000-0000-0000-000000000400'
from unnest(array['referencia','orden','informe','certificado','preoperatoria','oam']) as tipo;
insert into public.enlaces_trabajador_archivos (enlace_id, nombre, contenido)
select id, documento||'.pdf', '%PDF-ficticio'::bytea from public.enlaces_trabajador
where paquete='28700000-0000-0000-0000-000000000400';
set local "request.jwt.claim.sub" = '28700000-0000-0000-0000-000000000002';
select 'RR. HH. no ve el envío clínico (debe 0): ' || count(*) from public.enlaces_trabajador
where paquete='28700000-0000-0000-0000-000000000400';
reset role;
set local role anon;
set local "request.jwt.claim.sub" = '';
select 'el paciente puede listar los seis documentos del paquete (debe 6): ' || count(*)
from public.listar_enlace_trabajador(repeat('prueba287',5)) where pide_cedula;
select 'la referencia exige la cédula correcta (debe 0): ' || count(*)
from public.abrir_enlace_trabajador(repeat('prueba287',5),'referencia','0000') where contenido_base64 is not null;
select 'la referencia de la revisión firmada entrega el PDF (debe 1): ' || count(*)
from public.abrir_enlace_trabajador(repeat('prueba287',5),'referencia','7410') where contenido_base64 is not null;
select 'un documento no marcado no se entrega (debe 0): ' || count(*)
from public.abrir_enlace_trabajador(repeat('prueba287',5),'constancia','7410') where contenido_base64 is not null;
select 'acuse con cédula errada se rechaza (debe 0): '||count(*)
from public.entregar_documento_trabajador(repeat('prueba287',5),'referencia','0000','confirmar') where error is null;
select 'acuse expreso sin devolver PDF (debe 1): '||count(*)
from public.entregar_documento_trabajador(repeat('prueba287',5),'referencia','7410','confirmar') where error is null and contenido_base64 is null;
select 'PDF servido a petición (debe 1): '||count(*)
from public.entregar_documento_trabajador(repeat('prueba287',5),'referencia','7410','descargar') where error is null and contenido_base64 is not null;
reset role;
select 'ambas marcas solo en el documento elegido (debe 1): '||count(*)
from public.acuses_documentos_trabajador where recibido_en is not null and pdf_entregado_en is not null;
set local role authenticated;
set local request.jwt.claim.sub = '28700000-0000-0000-0000-000000000002';
select 'RR. HH. no puede leer el acuse clínico (debe 0): '||count(*) from public.acuses_documentos_trabajador;
rollback;

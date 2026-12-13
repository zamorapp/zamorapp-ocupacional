-- Empresas A y B ficticias. El historial y los avisos se revierten al terminar.
begin;
set local "request.jwt.claim.sub" = '';
insert into auth.users (id,email) values
 ('27400000-0000-0000-0000-000000000001','rrhh-b@prueba.invalid'),
 ('27400000-0000-0000-0000-000000000002','rrhh-a-restringido@prueba.invalid'),
 ('27400000-0000-0000-0000-000000000003','gerencia-b@prueba.invalid');
insert into public.miembros (org_id,usuario_id,rol,empresas_permitidas,permisos_portal) values
 ('10000000-0000-0000-0000-000000000001','27400000-0000-0000-0000-000000000001','gerente_empresa','{20000000-0000-0000-0000-00000000000b}',null),
 ('10000000-0000-0000-0000-000000000001','27400000-0000-0000-0000-000000000002','gerente_empresa','{20000000-0000-0000-0000-00000000000a}','{}'),
 ('10000000-0000-0000-0000-000000000001','27400000-0000-0000-0000-000000000003','gerente_medico','{20000000-0000-0000-0000-00000000000b}',null);
update public.miembros set permisos_portal=null
 where usuario_id='00000000-0000-0000-0000-0000000000a3' and org_id='10000000-0000-0000-0000-000000000001';
insert into public.trabajadores (id,org_id,empresa_id,cedula,nombres,apellidos) values
 ('27400000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','274001','Trabajadora','Ficticia');
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,estado,fecha) values
 ('27400000-0000-0000-0000-00000000000c','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','27400000-0000-0000-0000-00000000000a','borrador',public.hoy_caracas()-35);
insert into clinico.aptitudes (org_id,consulta_id,trabajador_id,clasificacion) values
 ('10000000-0000-0000-0000-000000000001','27400000-0000-0000-0000-00000000000c','27400000-0000-0000-0000-00000000000a','elegible');

reset role;
set local "request.jwt.claim.sub" = '';
update clinico.consultas set estado='firmada', firmada_en=public.ahora() where id='27400000-0000-0000-0000-00000000000c';
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'firma reciente con fecha anterior y sin solicitud (debe 1): ' || count(*) from public.constancias_por_preparar(null,50)
  where consulta_id='27400000-0000-0000-0000-00000000000c';
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'historial completo con búsqueda (debe 1): ' || count(*) from public.historial_aptitud('10000000-0000-0000-0000-000000000001', null,'ficticia',null,null,0,true,false)
  where consulta_id='27400000-0000-0000-0000-00000000000c';
select 'empresa no prepara PDF (debe 0): ' || count(*) from public.constancias_por_preparar(null,50);
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'guarda sin correo ni solicitud (debe 0): ' || public.guardar_constancia_lista('27400000-0000-0000-0000-00000000000c',encode(convert_to('%PDF-1.4 ' || repeat('x', 1000), 'UTF8'),'base64'));
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'empresa recibe aviso (debe 1): ' || count(*) from public.pulso_portal where empresa_id='20000000-0000-0000-0000-00000000000a';
select 'descarga sin correo (debe 1): ' || count(*) from public.entregar_constancia_rrhh('27400000-0000-0000-0000-00000000000c');
select 'no se ve como servicio (debe 0): ' || count(*) from public.historial_aptitud('10000000-0000-0000-0000-000000000001',null,'ficticia',null,null,0,false,true);
select 'período fuera de rango (debe 0): ' || count(*) from public.historial_aptitud('10000000-0000-0000-0000-000000000001',null,'ficticia',public.hoy_caracas(),null,0,false,false)
  where consulta_id='27400000-0000-0000-0000-00000000000c';
set local "request.jwt.claim.sub" = '27400000-0000-0000-0000-000000000001';
select 'otra empresa no recibe aviso (debe 0): ' || count(*) from public.pulso_portal where empresa_id='20000000-0000-0000-0000-00000000000a';
select 'otra empresa (debe 0): ' || count(*) from public.historial_aptitud('10000000-0000-0000-0000-000000000001',null,'ficticia',null,null,0,false,false)
  where consulta_id='27400000-0000-0000-0000-00000000000c';
set local "request.jwt.claim.sub" = '27400000-0000-0000-0000-000000000002';
select 'sin permiso (debe 0): ' || count(*) from public.historial_aptitud('10000000-0000-0000-0000-000000000001',null,'ficticia',null,null,0,false,false);
select 'sin permiso de descargas no recibe aviso (debe 0): ' || count(*) from public.pulso_portal;
reset role;
select 'depósito de escaneos incluido (debe 1): ' || (position('facturas-fiscales' in pg_get_functiondef('public.archivos_para_respaldo(timestamptz)'::regprocedure))>0)::int;
rollback;

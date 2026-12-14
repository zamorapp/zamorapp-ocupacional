-- Datos mínimos: una organización, empresas A y B, un administrador, un médico limitado a A y RR. HH. de A.
insert into auth.users (id,email) values
 ('00000000-0000-0000-0000-0000000000a1','admin@x'),('00000000-0000-0000-0000-0000000000a2','medA@x'),('00000000-0000-0000-0000-0000000000a3','rrhhA@x');
insert into public.organizaciones (id,nombre) values ('10000000-0000-0000-0000-000000000001','Org');
insert into public.empresas (id,org_id,razon_social,rif) values
 ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','A','J-1'),
 ('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000001','B','J-2');
delete from public.miembros;
insert into public.miembros (org_id,usuario_id,rol,empresas_permitidas) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a1','administrador',null),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a2','medico','{20000000-0000-0000-0000-00000000000a}'),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a3','gerente_empresa','{20000000-0000-0000-0000-00000000000a}');
insert into public.trabajadores (id,org_id,empresa_id,cedula,nombres,apellidos,creado_en) values
 ('30000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','1','Ana','A','2020-01-01'),
 ('30000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000b','2','Beto','B','2020-01-01');
-- consulta cerrada en B con diagnóstico, borrador en A
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,estado,fecha) values
 ('40000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000b','30000000-0000-0000-0000-00000000000b','cerrada','2024-01-01'),
 ('40000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-00000000000a','borrador',public.hoy_caracas());
insert into clinico.diagnosticos (org_id,consulta_id,cie10,descripcion) values ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-00000000000b','F32','Depresión');
insert into clinico.aptitudes (org_id,consulta_id,trabajador_id,clasificacion) values
 ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-00000000000a','no_elegible'),
 ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-00000000000b','30000000-0000-0000-0000-00000000000b','elegible');
-- Fijación explícita de la cuenta administradora ficticia para las pruebas de autorización.
update public.organizaciones set titular_administrativo_id='00000000-0000-0000-0000-0000000000a1'
 where id='10000000-0000-0000-0000-000000000001';
update public.miembros set acceso_clinico=true where rol='administrador';
-- Otro médico y una enfermera de la empresa A (para probar la firma)
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a4','medA2@x'),('00000000-0000-0000-0000-0000000000a5','enfA@x');
insert into public.miembros (org_id,usuario_id,rol,empresas_permitidas) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a4','medico','{20000000-0000-0000-0000-00000000000a}'),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a5','enfermeria','{20000000-0000-0000-0000-00000000000a}');

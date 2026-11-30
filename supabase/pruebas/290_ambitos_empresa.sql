begin;
set local request.jwt.claims = '{"aal":"aal2"}';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
update public.empresas set gestiona_proyectos=true, gestiona_sucursales=true
where id='20000000-0000-0000-0000-00000000000a';
insert into public.sedes(id,org_id,empresa_id,nombre) values
 ('29000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Sucursal ficticia');
set local role authenticated;
insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde) values
 ('29000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-A','Proyecto A','2025-01-01'),
 ('29000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-B','Proyecto B','2025-01-01');
select public.asignar_ambito_empresa('30000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a',
 '29000000-0000-0000-0000-000000000002','29000000-0000-0000-0000-000000000001','2026-01-01') \gset
select public.asignar_ambito_empresa('30000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a',
 '29000000-0000-0000-0000-000000000003','29000000-0000-0000-0000-000000000001','2026-07-01') \gset
reset role;
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,estado,fecha) values
 ('29000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-00000000000a','cerrada','2025-12-05'),
 ('29000000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-00000000000a','cerrada','2026-03-05'),
 ('29000000-0000-0000-0000-000000000013','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-00000000000a','cerrada','2026-08-05');
insert into clinico.diagnosticos(org_id,consulta_id,cie10,descripcion)
values ('10000000-0000-0000-0000-000000000001','29000000-0000-0000-0000-000000000012','J00','Cuadro ficticio A'),
       ('10000000-0000-0000-0000-000000000001','29000000-0000-0000-0000-000000000013','J30','Cuadro ficticio B');
set local role authenticated;
with r as (
 select a.ambito,a.esperado,public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000a','2025-12-01','2026-09-30',a.ambito,a.unidad) j
 from (values ('general',1,null::uuid),('proyecto',1,'29000000-0000-0000-0000-000000000002'),('sucursal',2,'29000000-0000-0000-0000-000000000001'),('consolidado',2,null)) a(ambito,esperado,unidad)
)
select 'cuatro ámbitos con cifras separadas (debe 4): '||count(*) from r where (j->>'consultas')::int=esperado;
select 'consolidado deduplica trabajador (debe 1): '||(public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000a',
 '2026-01-01','2026-09-30','consolidado',null)->>'personas_con_diagnostico');
select 'informe general excluye los diagnósticos de proyecto (debe 0): '||(public.reporte_vigilancia(
 '20000000-0000-0000-0000-00000000000a','2026-01-01','2026-09-30')->'morbilidad'->>'total');
select 'un proyecto no cruza a otra empresa (debe 1): '||(
 public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000b','2026-01-01','2026-09-30','proyecto','29000000-0000-0000-0000-000000000002') is null)::int;
rollback;

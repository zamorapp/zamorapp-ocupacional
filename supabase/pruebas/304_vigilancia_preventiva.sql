-- Empresa efímera, separada de las consultas y seguimientos de los demás ensayos.
begin;
reset role;
set local "request.jwt.claim.sub" = '';
insert into public.empresas(id,org_id,razon_social,rif) values
 ('30400000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','Taller de ensayo 304','J-304');
insert into auth.users(id,email) values ('30400000-0000-0000-0000-0000000000aa','medico304@prueba.invalid');
insert into public.miembros(org_id,usuario_id,rol,empresas_permitidas) values
 ('10000000-0000-0000-0000-000000000001','30400000-0000-0000-0000-0000000000aa','medico','{30400000-0000-0000-0000-00000000000a}');
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos)
select ('30400000-0000-0000-0000-0000000000a'||i)::uuid,org_id,id,'30400'||i,'Ensayo','Persona '||i
from public.empresas cross join generate_series(1,5) i where id='30400000-0000-0000-0000-00000000000a';

-- El trabajador 1 repite semana y grupo. El 4 tiene un código incompleto y el 5 solo
-- consultas excluidas por fecha o estado. Los límites se cuentan en días completos de Caracas.
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,estado,fecha)
select ('30400000-0000-0000-0000-0000000000c'||v.id)::uuid,w.org_id,w.empresa_id,w.id,'borrador',public.hoy_caracas()-v.dias
from (values ('1',1,7),('2',1,1),('3',2,2),('4',3,3),('5',4,4),('6',1,8),('7',2,35),
             ('8',5,36),('9',5,0),('a',5,5)) v(id,persona,dias)
join public.trabajadores w on w.id=('30400000-0000-0000-0000-0000000000a'||v.persona)::uuid;
insert into clinico.diagnosticos(org_id,consulta_id,cie10,descripcion)
select '10000000-0000-0000-0000-000000000001',('30400000-0000-0000-0000-0000000000c'||v.id)::uuid,v.codigo,'Ejemplo 304'
from (values ('1','J00'),('1','J01.9'),('2','J10'),('2','M54.5'),('3','L20'),('3','S00'),
             ('4','T98.3'),('5','J1'),('6',' m25.1 '),('7','T99'),('8','J11'),('9','J11'),('a','J11')) v(id,codigo);
update clinico.consultas set estado='firmada',firmada_en=public.ahora()
where empresa_id='30400000-0000-0000-0000-00000000000a' and id<>'30400000-0000-0000-0000-0000000000ca';
insert into public.puestos(id,org_id,empresa_id,nombre,riesgos)
select '30400000-0000-0000-0000-0000000000d1',org_id,id,'Puesto 304','{"fisico":["Ruido"]}'
from public.empresas where id='30400000-0000-0000-0000-00000000000a';
insert into public.evaluaciones_riesgos(id,org_id,empresa_id,titulo,fecha,filas,estado)
select '30400000-0000-0000-0000-0000000000e1',org_id,id,'Ensayo 304',public.hoy_caracas()-5,
       '[{"id":"r1","agente":"Ruido"}]','cerrada'
from public.empresas where id='30400000-0000-0000-0000-00000000000a';

create function pg_temp.panel304(empresa uuid default '30400000-0000-0000-0000-00000000000a')
returns jsonb language sql stable security invoker as $$
  select public.vigilancia_preventiva('10000000-0000-0000-0000-000000000001',empresa)
$$;
create function pg_temp.denegado304(empresa uuid)
returns int language plpgsql security invoker as $$
begin
  perform pg_temp.panel304(empresa);
  return 0;
exception when insufficient_privilege then return 1;
end $$;

set local role authenticated;
set local "request.jwt.claim.sub" = '30400000-0000-0000-0000-0000000000aa';
select 'Cinco semanas completas de Caracas (debe 5): ' || count(*)
from jsonb_array_elements(pg_temp.panel304()->'semanas') with ordinality s(f,n)
where (f->>'desde')::date=public.hoy_caracas()-7*n::int and (f->>'hasta')::date=public.hoy_caracas()-7*n::int+6;
select 'Personas únicas por semana y grupo, borradores y hoy excluidos (debe 1): ' || count(*)
from (select pg_temp.panel304()->'semanas' s) q
where s->0 @> '{"atendidos":4,"codificados":3,"respiratorio":1,"muscular":1,"piel":1,"lesiones":2}';
select 'Días 8 y 35 incluidos, día 36 excluido y T99 fuera de lesiones (debe 1): ' || count(*)
from (select pg_temp.panel304()->'semanas' s) q
where s->1 @> '{"atendidos":1,"muscular":1}' and s->2 @> '{"atendidos":0}' and s->3 @> '{"atendidos":0}'
  and s->4 @> '{"atendidos":1,"lesiones":0}';

insert into public.protocolos_puesto(puesto_id,empresa_id,grupo,agente,revision,titulo,criterio,acciones,revisar_en)
values ('30400000-0000-0000-0000-0000000000d1','30400000-0000-0000-0000-00000000000a','fisico','Ruido',1,
        'Ensayo 304','Tarea de ensayo','Revisar exposición',public.hoy_caracas());
insert into public.restricciones_laborales(empresa_id,trabajador_id,version,etapa,fecha,plazo,proxima_revision,medida,evolucion,participacion)
select empresa_id,id,1,'inicio',public.hoy_caracas()-3,public.hoy_caracas()+3,
       public.hoy_caracas()+case when cedula='304002' then 0 else 1 end,'Ajuste temporal','Revisión de tarea','Trabajador consultado'
from public.trabajadores where empresa_id='30400000-0000-0000-0000-00000000000a' and cedula in ('304002','304003');
insert into public.entrega_resultados(consulta_id,revision,empresa_id,trabajador_id,etapa,ocurrido_en,canal,evidencia)
select id,revision,empresa_id,trabajador_id,'disponible',fecha::timestamp at time zone 'America/Caracas','interno','resultado_validado'
from public.consultas where id in ('30400000-0000-0000-0000-0000000000c1','30400000-0000-0000-0000-0000000000c2');
select 'Protocolo a revisar y riesgo sin plan (debe 1): ' || count(*) where
  pg_temp.panel304() @> '{"protocolos":1,"revisar":1,"sinPlan":1,"vencidas":0,"verificar":0}';
select 'Dos resultados de una persona, una revisión hoy y otra futura (debe 1): ' || count(*)
from (select pg_temp.panel304() p) q where p @> '{"disponibles":2,"sinConfirmar":2,"restricciones":2,"revisiones":1}'
  and jsonb_array_length(p->'pendientes')=2
  and p#>'{pendientes,0}' @> '{"tipo":"entrega","trabajador":"30400000-0000-0000-0000-0000000000a1"}'
  and (p#>>'{pendientes,0,fecha}')::date=public.hoy_caracas()-7
  and p#>'{pendientes,1}' @> '{"tipo":"revision","trabajador":"30400000-0000-0000-0000-0000000000a2"}';

insert into public.entrega_resultados(consulta_id,revision,empresa_id,trabajador_id,etapa,ocurrido_en,canal,evidencia,confirmacion_trabajador)
select consulta_id,revision,empresa_id,trabajador_id,'comunicado',public.ahora(),'presencial','acuse_firmado',true
from public.entrega_resultados where empresa_id='30400000-0000-0000-0000-00000000000a' and etapa='disponible';
insert into public.restricciones_laborales(empresa_id,trabajador_id,version,etapa,fecha,evolucion,participacion,verificacion_medica)
values ('30400000-0000-0000-0000-00000000000a','30400000-0000-0000-0000-0000000000a2',2,'cierre',public.hoy_caracas(),
        'Revisión final de tarea','Trabajador consultado',true);
insert into public.protocolos_puesto(puesto_id,empresa_id,grupo,agente,revision,titulo,criterio,acciones,revisar_en)
values ('30400000-0000-0000-0000-0000000000d1','30400000-0000-0000-0000-00000000000a','fisico','Ruido',2,
        'Ensayo 304','Tarea de ensayo','Revisar exposición',public.hoy_caracas()+30);
select 'Solo versiones vigentes, sin tareas cerradas (debe 1): ' || count(*)
from (select pg_temp.panel304() p) q where p @> '{"disponibles":2,"sinConfirmar":0,"restricciones":1,"revisiones":0,"protocolos":1,"revisar":0}'
  and p->'pendientes'='[]'::jsonb;

select 'Médico sin acceso a empresa B (debe 1): ' || pg_temp.denegado304('20000000-0000-0000-0000-00000000000b');
select 'Anónimo sin permiso de ejecución (debe 1): ' || (not has_function_privilege('anon','public.vigilancia_preventiva(uuid,uuid)','execute'))::int;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'RRHH sin panel clínico de A (debe 1): ' || pg_temp.denegado304('20000000-0000-0000-0000-00000000000a');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería sin panel clínico de A (debe 1): ' || pg_temp.denegado304('20000000-0000-0000-0000-00000000000a');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Administrador con acceso clínico sin panel médico (debe 1): ' || pg_temp.denegado304('20000000-0000-0000-0000-00000000000a');
set local "request.jwt.claim.sub" = '30400000-0000-0000-0000-0000000000aa';
set local "zamorapp.local" = 'on';
select 'Copia local sin datos de nube (debe 1): ' || pg_temp.denegado304('30400000-0000-0000-0000-00000000000a');
rollback;

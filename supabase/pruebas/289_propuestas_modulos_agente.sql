\pset tuples_only on
begin;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select public.crear_llave_agente('10000000-0000-0000-0000-000000000001','Gestiones 289','crear',7)->>'llave' llave \gset k_
select public.crear_llave_agente('10000000-0000-0000-0000-000000000001','Segunda 289','crear',7)->>'llave' llave \gset otra_
select public.crear_llave_agente('10000000-0000-0000-0000-000000000001','Lectura 289','consultar',7)->>'llave' llave \gset lect_
select '{"referencia":"28900000-0000-4000-8000-000000000001","operacion":"jornada","empresa_id":"20000000-0000-0000-0000-00000000000a","detalle":"Organizar turno B"}'::jsonb d \gset
set local role anon;
set local request.jwt.claim.sub='';
select 'rechaza lectura (debe 1): ' || ((public.agente(:'lect_llave','proponer_gestion',:'d')->>'ok')='false')::int;
select 'valida ambito y permisos (debe 4): ' || count(*) from (values ('{"operacion":"ergonomia"}'),('{"operacion":"facturacion"}'),('{"operacion":"consulta_borrador","trabajador_id":"30000000-0000-0000-0000-00000000000a"}'),('{"empresa_id":"28900000-0000-4000-8000-000000000099"}')) x(delta)
where public.agente(:'k_llave','proponer_gestion',:'d'::jsonb || delta::jsonb)->>'ok'='false';
select 'rechaza datos de ejecucion arbitraria (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d'::jsonb || '{"aprobar":true}')->>'ok')='false')::int;
select 'ensayo (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d',true)->'resultado'->>'estado')='ensayo')::int;
reset role;
select 'ensayo sin fila (debe 0): ' || count(*) from public.agentes_gestiones;
set local role anon;
select 'crea pendiente (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d')->'resultado'->>'estado')='pendiente')::int;
select 'reintento (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d')->>'ok')='true')::int;
select 'bloquea reuso con otro contenido (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d'::jsonb || '{"detalle":"Otro"}')->>'ok')='false')::int;
select 'segunda llave sin acceso (debe 1): ' || ((public.agente(:'otra_llave','ver_gestion',jsonb_build_object('referencia',:'d'::jsonb->>'referencia'))->>'ok')='false')::int;
select 'anon no decide (debe 1): ' || (not has_function_privilege('anon','public.decidir_gestion_agente(uuid,text)','EXECUTE'))::int;
reset role;
select 'una sola fila (debe 1): ' || count(*) from public.agentes_gestiones;
select id id from public.agentes_gestiones where referencia=(:'d'::jsonb->>'referencia')::uuid \gset p_
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a2';
select 'otra sesion no ve la propuesta (debe 0): ' || count(*) from public.agentes_gestiones;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'aprueba (debe 1): ' || (public.decidir_gestion_agente(:'p_id','aprobada')='aprobada')::int;
select 'completa (debe 1): ' || (public.decidir_gestion_agente(:'p_id','completada')='completada')::int;
set local role anon;
set local request.jwt.claim.sub='';
select 'solo devuelve estado (debe 1): ' || ((r->'resultado'->>'estado'='completada') and not ((r->'resultado') ? 'detalle'))::int
from (select public.agente(:'k_llave','ver_gestion',jsonb_build_object('referencia',:'d'::jsonb->>'referencia')) r) x;
reset role;
update public.miembros set acceso_clinico=true where usuario_id='00000000-0000-0000-0000-0000000000a1';
update public.agentes_llaves set documentos=true,vigilancia=true,cobros=true where nombre='Gestiones 289';
set local role anon;
reset role;
create temp table casos_gestion as select jsonb_strip_nulls(jsonb_build_object(
  'operacion',op,'referencia',gen_random_uuid(),'detalle','Texto de prueba',
  'empresa_id',case when ambito<>'org' then '20000000-0000-0000-0000-00000000000a' end,
  'trabajador_id',case when ambito in ('traslado','paciente') then '30000000-0000-0000-0000-00000000000a' end,
  'empresa_destino_id',case when ambito='traslado' then '20000000-0000-0000-0000-00000000000b' end,
  'contrato',case when ambito='contrato' then 'QA-1' end,
  'correo_destino',case when op='correo_individual' then 'prueba@example.invalid' end,
  'documento',case when op='correo_individual' then 'Folio 1' end)) datos from (values
 ('editar_ficha','paciente'),
 ('traslado_empresa','traslado'),
 ('consulta_borrador','paciente'),
 ('historia_borrador','paciente'),
 ('restricciones','paciente'),
 ('enfermeria','paciente'),
 ('paraclinicos','paciente'),
 ('remision','paciente'),
 ('recepcion_parcial','paciente'),
 ('referencia','paciente'),
 ('documentos_paciente','paciente'),
 ('correo_individual','paciente'),
 ('bienestar','paciente'),
 ('accidente','empresa'),
 ('investigacion','empresa'),
 ('riesgo_puesto','empresa'),
 ('ergonomia','empresa'),
 ('psicosocial','empresa'),
 ('inspeccion','empresa'),
 ('proyecto','contrato'),
 ('nomina','empresa'),
 ('solicitud_rrhh','empresa'),
 ('avisos_rrhh','empresa'),
 ('jornada','empresa'),
 ('prestador','empresa'),
 ('facturacion','empresa'),
 ('configuracion','org'),
 ('equipos','org'),
 ('restauracion','org'),
 ('sincronizacion','org')
) x(op,ambito);
grant select on casos_gestion to anon,authenticated;
set local role anon;
select 'todos los escenarios autorizados en ensayo (debe 30): ' || count(*) from casos_gestion
 where public.agente(:'k_llave','proponer_gestion',datos,true)->'resultado'->>'estado'='ensayo';
savepoint matriz_aprobacion;
select 'cada operación comienza pendiente (debe 30): ' || count(*) from casos_gestion
 where public.agente(:'k_llave','proponer_gestion',datos,false)->'resultado'->>'estado'='pendiente';
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
do $$ declare propuesta uuid; n int := 0; begin
  for propuesta in select g.id from public.agentes_gestiones g join casos_gestion c on g.referencia=(c.datos->>'referencia')::uuid loop
    begin
      perform public.decidir_gestion_agente(propuesta,'completada');
      raise exception 'Se completó una gestión sin aprobar';
    exception when serialization_failure then null;
    end;
    perform public.decidir_gestion_agente(propuesta,'aprobada');
    n := n + 1;
  end loop;
  if n<>30 then raise exception 'Se esperaban 30 decisiones individuales, hubo %',n; end if;
end $$;
select 'una decisión individual por operación (debe 30): ' || count(*) from public.agentes_gestiones g
 join casos_gestion c on g.referencia=(c.datos->>'referencia')::uuid where g.estado='aprobada' and g.decidido_en is not null;
rollback to matriz_aprobacion;
select 'rechaza correo multiple (debe 1): ' || ((public.agente(:'k_llave','proponer_gestion',:'d'::jsonb ||
 '{"operacion":"correo_individual","trabajador_id":"30000000-0000-0000-0000-00000000000a","correo_destino":"a@example.invalid,b@example.invalid","documento":"Folio-1"}',true)->>'ok')='false')::int;
select public.agente(:'k_llave','proponer_gestion',:'d'::jsonb ||
 '{"referencia":"28900000-0000-4000-8000-000000000002","operacion":"historia_borrador","trabajador_id":"30000000-0000-0000-0000-00000000000a"}') r \gset
reset role;
select id id from public.agentes_gestiones where operacion='historia_borrador' \gset clin_
select set_config('qa.propuesta',:'clin_id',true) \gset
update public.miembros set acceso_clinico=false where usuario_id='00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'pierde lectura al retirar acceso clinico (debe 0): ' || count(*) from public.agentes_gestiones where id=:'clin_id';
do $$ begin
 perform public.decidir_gestion_agente(current_setting('qa.propuesta')::uuid,'aprobada');
 raise exception 'FALLA: se decidió después de retirar acceso clínico';
exception when insufficient_privilege then raise notice 'comprueba acceso clínico al aprobar (debe 1): 1'; end $$;
reset role;
update public.miembros set acceso_clinico=true where usuario_id='00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
select 'descarta individualmente (debe 1): ' || (public.decidir_gestion_agente(:'clin_id','descartada')='descartada')::int;
reset role;
update public.agentes_gestiones set creado_en=public.ahora()-interval '400 days' where id=:'clin_id';
select count(*) from public.limpieza_correr(false) \gset
select 'el ensayo de limpieza conserva la propuesta (debe 1): ' || count(*) from public.agentes_gestiones where id=:'clin_id';
select count(*) from public.limpieza_correr(true) \gset
select 'se retira solo la propuesta vencida (debe 1): ' || count(*) from public.agentes_gestiones where id in (:'p_id',:'clin_id');
rollback;

-- Seguimiento de dos empresas ficticias. Las escrituras válidas y las denegaciones
-- pasan por la misma tabla y las mismas políticas que usa la aplicación.
begin;
set local "request.jwt.claim.sub" = '';
insert into public.evaluaciones_riesgos (id, org_id, empresa_id, titulo, fecha, filas, estado)
values
 ('30000000-0000-0000-0000-0000000000e1','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','Taller de ensayo',public.hoy_caracas()-5,
  '[{"id":"r1","agente":"Ruido"},{"id":"r2"},{"id":"r2"}]', 'borrador'),
 ('30000000-0000-0000-0000-0000000000e2','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000b','Oficina de ensayo',public.hoy_caracas()-5,
  '[{"id":"r1","agente":"Ruido"}]', 'cerrada');

-- Plantilla de ensayo. Solo un rechazo con el código esperado cuenta como acierto.
create function pg_temp.accion300(v integer, paso text, cambios jsonb default '{}', rechazo text default '')
returns integer language plpgsql security invoker as $$
declare
  f public.seguimiento_riesgos;
  hoy date := public.hoy_caracas();
begin
  f.evaluacion_id := '30000000-0000-0000-0000-0000000000e1';
  f.fila_id := 'r1';
  f.version := v;
  f.origen := '{"agente":"Ruido","id":"r1"}';
  f.etapa := paso;
  f.fecha := hoy-3;
  f.responsable := 'Equipo de prevención';
  f.detalle := 'Control en la fuente';
  f.tipo := case when paso = 'plan' then 'ingenieria' else '' end;
  f.criterio := case when paso = 'plan' then 'Repetir la medición en condiciones comparables' else '' end;
  f.justificacion := '';
  f.evidencia := case when paso = 'plan' then '' else 'Registro de inspección del equipo' end;
  f.participacion := case when paso = 'verificacion' then 'Revisión con los operadores' else '' end;
  f.resultado := case when paso = 'verificacion' then 'eficaz' else '' end;
  f.siguiente := '';
  f.plazo := case when paso <> 'verificacion' then hoy+1 end;
  f := jsonb_populate_record(f, cambios);
  begin
    insert into public.seguimiento_riesgos select (f).*;
  exception when others then
    if rechazo = sqlstate then return 1; end if;
    raise;
  end;
  if rechazo <> '' then raise exception 'Se aceptó una acción no válida. Paso %, versión %', paso, v; end if;
  return 1;
end $$;

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'No se sigue un borrador (debe 1): ' || pg_temp.accion300(1,'plan','{}','23514');
update public.evaluaciones_riesgos set estado = 'cerrada' where id = '30000000-0000-0000-0000-0000000000e1';
select 'No se inicia en otra empresa (debe 1): ' || pg_temp.accion300(1,'plan','{"evaluacion_id":"30000000-0000-0000-0000-0000000000e2"}','42501');
select 'Sin fila (debe 1): ' || pg_temp.accion300(1,'plan','{"fila_id":"r3","origen":{"id":"r3"}}','23514');
select 'Fila duplicada (debe 1): ' || pg_temp.accion300(1,'plan','{"fila_id":"r2","origen":{"id":"r2"}}','23514');
select 'Objeto de origen incompleto (debe 1): ' || pg_temp.accion300(1,'plan','{"origen":{"id":"r1"}}','23514');
select 'Primero se planifica (debe 1): ' || pg_temp.accion300(1,'ejecucion','{}','23514');
select 'Fecha anterior al estudio (debe 1): ' || pg_temp.accion300(1,'plan',jsonb_build_object('fecha',public.hoy_caracas()-6),'23514');
select 'Acción en el futuro (debe 1): ' || pg_temp.accion300(1,'plan',jsonb_build_object('fecha',public.hoy_caracas()+1),'23514');
select 'Plazo anterior a la acción (debe 1): ' || pg_temp.accion300(1,'plan',jsonb_build_object('plazo',public.hoy_caracas()-4),'23514');
select 'Falta plazo (debe 1): ' || pg_temp.accion300(1,'plan','{"plazo":null}','23514');
select 'Falta responsable (debe 1): ' || pg_temp.accion300(1,'plan','{"responsable":" \t "}','23514');
select 'Responsable demasiado largo (debe 1): ' || pg_temp.accion300(1,'plan',jsonb_build_object('responsable',repeat('a',141)),'23514');
select 'Detalle demasiado largo (debe 1): ' || pg_temp.accion300(1,'plan',jsonb_build_object('detalle',repeat('b',1201)),'23514');
select 'Falta criterio (debe 1): ' || pg_temp.accion300(1,'plan','{"criterio":""}','23514');
select 'Protección personal sin justificar (debe 1): ' || pg_temp.accion300(1,'plan','{"tipo":"epp"}','23514');
select 'Control administrativo sin justificar (debe 1): ' || pg_temp.accion300(1,'plan','{"tipo":"administrativa","justificacion":"  "}','23514');

select 'Plan con valores de autor y empresa ignorados (debe 1): ' || pg_temp.accion300(1,'plan',
  '{"tipo":"epp","justificacion":"Protección temporal mientras se modifica el equipo","autor":"00000000-0000-0000-0000-0000000000a1",
    "creado_en":"1990-01-01T00:00:00Z","org_id":"10000000-0000-0000-0000-000000000002","empresa_id":"20000000-0000-0000-0000-00000000000b"}');
select 'Alcance, fecha y autor determinados por el servidor (debe 1): ' || count(*) from public.seguimiento_riesgos
  where evaluacion_id='30000000-0000-0000-0000-0000000000e1' and org_id='10000000-0000-0000-0000-000000000001'
  and empresa_id='20000000-0000-0000-0000-00000000000a' and autor=auth.uid() and creado_en > '1990-01-01T00:00:00Z';
select 'Reintento con versión usada (debe 1): ' || pg_temp.accion300(1,'plan','{}','23514');
select 'Salto de versión (debe 1): ' || pg_temp.accion300(3,'plan','{}','23514');
select 'Replanificación antes de ejecutar (debe 1): ' || pg_temp.accion300(2,'plan');
select 'Sin ejecución previa (debe 1): ' || pg_temp.accion300(3,'verificacion','{}','23514');
select 'Retroceso de fecha (debe 1): ' || pg_temp.accion300(3,'ejecucion',jsonb_build_object('fecha',public.hoy_caracas()-4),'23514');
select 'Falta evidencia de ejecución (debe 1): ' || pg_temp.accion300(3,'ejecucion','{"evidencia":""}','23514');
select 'Falta plazo de verificación (debe 1): ' || pg_temp.accion300(3,'ejecucion','{"plazo":null}','23514');
select 'Ejecución registrada (debe 1): ' || pg_temp.accion300(3,'ejecucion');
select 'No se omite verificar (debe 1): ' || pg_temp.accion300(4,'plan','{}','23514');
select 'Falta participación (debe 1): ' || pg_temp.accion300(4,'verificacion','{"participacion":""}','23514');
select 'Falta evidencia de eficacia (debe 1): ' || pg_temp.accion300(4,'verificacion','{"evidencia":""}','23514');
select 'Parcial sin acción (debe 1): ' || pg_temp.accion300(4,'verificacion',jsonb_build_object('resultado','parcial','plazo',public.hoy_caracas()),'23514');
select 'Ineficaz sin plazo (debe 1): ' || pg_temp.accion300(4,'verificacion','{"resultado":"ineficaz","siguiente":"Revisar"}','23514');
select 'Inconcluso con próxima medida (debe 1): ' || pg_temp.accion300(4,'verificacion',
  jsonb_build_object('resultado','inconcluso','siguiente','Repetir la medición','plazo',public.hoy_caracas()+1));
select 'Reinicio tras revisar (debe 1): ' || pg_temp.accion300(5,'plan');
select 'Nueva ejecución (debe 1): ' || pg_temp.accion300(6,'ejecucion');
select 'Eficaz con pendientes no cierra (debe 1): ' || pg_temp.accion300(7,'verificacion','{"siguiente":"Revisar"}','23514');
select 'Verificación eficaz (debe 1): ' || pg_temp.accion300(7,'verificacion');

set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'RR. HH. sin lectura (debe 0): ' || count(*) from public.seguimiento_riesgos;
select 'RR. HH. sin escritura (debe 1): ' || pg_temp.accion300(8,'plan','{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería sin lectura de medidas (debe 0): ' || count(*) from public.seguimiento_riesgos;
select 'Leer la evaluación no permite agregar medidas (debe 1): ' || pg_temp.accion300(8,'plan','{}','42501');

set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Otra empresa tiene su propio historial (debe 1): ' || pg_temp.accion300(1,'plan','{"evaluacion_id":"30000000-0000-0000-0000-0000000000e2"}');
update public.evaluaciones_riesgos set estado='borrador' where id='30000000-0000-0000-0000-0000000000e1';
update public.evaluaciones_riesgos set filas='[{"id":"r1","agente":"Vibración"}]', estado='cerrada'
  where id='30000000-0000-0000-0000-0000000000e1';
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'El historial se limita a una empresa (debe 7): ' || count(*) from public.seguimiento_riesgos;
select 'No acepta el origen sustituido (debe 1): ' || pg_temp.accion300(8,'plan','{}','23514');
select 'Nuevo origen requiere un plan (debe 1): ' || pg_temp.accion300(8,'ejecucion','{"origen":{"id":"r1","agente":"Vibración"}}','23514');
select 'La numeración sigue al cambiar el riesgo (debe 1): ' || pg_temp.accion300(8,'plan','{"origen":{"id":"r1","agente":"Vibración"}}');
select 'La eficacia anterior no se hereda (debe 0): ' || count(*) from public.seguimiento_riesgos
  where origen->>'agente'='Vibración' and resultado='eficaz';
select 'Sin edición, borrado ni truncado (debe 0): ' ||
  has_table_privilege('authenticated','public.seguimiento_riesgos','UPDATE,DELETE,TRUNCATE')::int;
select 'Sin acceso anónimo (debe 0): ' ||
  has_table_privilege('anon','public.seguimiento_riesgos','SELECT,INSERT')::int;
rollback;

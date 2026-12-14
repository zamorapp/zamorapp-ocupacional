-- Casos ficticios. El período selecciona eventos y el día de Caracas determina el plazo.
begin;
reset role;
set local "request.jwt.claim.sub" = '';
insert into public.empresas (id, org_id, razon_social, rif) values
  ('29900000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Prueba de seguimiento 299','J-299001'),
  ('29900000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Prueba de otra empresa 299','J-299002');
insert into public.eventos (org_id, empresa_id, tipo, fecha_hora, acciones) values
  ('10000000-0000-0000-0000-000000000001','29900000-0000-0000-0000-000000000001','incidente','2025-08-31 23:59:59.900-04',
   jsonb_build_array(
    jsonb_build_object('accion','Histórica','estado','cumplida'),
    jsonb_build_object('descripcion','Hoy','estado','pendiente','responsable','SST','fecha',public.hoy_caracas()),
    jsonb_build_object('descripcion','Próxima','estado','en_proceso','responsable','SST','fecha',public.hoy_caracas()+1),
    jsonb_build_object('descripcion','Atrasada','estado','pendiente','responsable','SST','fecha',public.hoy_caracas()-1),
    jsonb_build_object('descripcion','Sin fecha','estado','pendiente','responsable','SST','fecha',''),
    jsonb_build_object('descripcion','Sin asignar','estado','en_proceso','responsable','   ','fecha',public.hoy_caracas()-1),
    jsonb_build_object('descripcion','Dos faltantes','estado','pendiente'),
    jsonb_build_object('descripcion','No bisiesto','estado','pendiente','responsable','SST','fecha','2025-02-29'),
    jsonb_build_object('descripcion','Día imposible','estado','pendiente','responsable','SST','fecha','2025-04-31'),
    jsonb_build_object('descripcion','Fecha libre','estado','pendiente','responsable','SST','fecha','pronto'),
    jsonb_build_object('descripcion','Sin estado','responsable','SST','fecha',public.hoy_caracas()),
    jsonb_build_object('descripcion',' ','estado','pendiente','responsable','SST','fecha',public.hoy_caracas())
   )),
  ('10000000-0000-0000-0000-000000000001','29900000-0000-0000-0000-000000000001','incidente','2025-09-01 00:00:00-04',
   '[{"descripcion":"Fuera del período","estado":"cumplida"}]'),
  ('10000000-0000-0000-0000-000000000001','29900000-0000-0000-0000-000000000002','incidente','2025-08-31 10:00:00-04',
   '[{"descripcion":"Otra empresa","estado":"cumplida"}]');

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
with resumen as materialized (
  select public.inspeccion_conteos('29900000-0000-0000-0000-000000000001','2025-08-31','2025-08-31')->'acciones' as a
)
select caso || ' (debe ' || esperado || '): ' || coalesce(a ->> clave, 'FALLA')
from resumen cross join (values
  ('Solo la empresa y el día seleccionados en Caracas', 'total', 12),
  ('Al día suma la ejecución histórica y las dos abiertas completas en plazo', 'cumplidos', 3),
  ('Ejecución ya registrada', 'ejecutadas', 1),
  ('Plazo vigente incluye el día límite', 'en_plazo', 2),
  ('Solo pendiente vencida con datos completos', 'vencidas', 1),
  ('Una acción con varios datos ausentes cuenta solo una vez', 'incompletas', 8),
  ('Pendientes sin fecha válida', 'sin_fecha', 5),
  ('Pendientes sin responsable', 'sin_responsable', 2)
) prueba(caso, clave, esperado);
select 'Período sin acciones (debe 0): ' || (public.inspeccion_conteos('29900000-0000-0000-0000-000000000001','2025-08-01','2025-08-30')->'acciones'->>'total');

-- El médico restringido a la empresa A no ve los registros de esta empresa.
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Acciones fuera del alcance del médico (debe 0): ' || (public.inspeccion_conteos('29900000-0000-0000-0000-000000000001','2025-08-31','2025-08-31')->'acciones'->>'total');
select 'Acceso anónimo deshabilitado (debe 0): ' || has_function_privilege('anon','public.inspeccion_conteos(uuid,date,date)','execute')::int;
rollback;

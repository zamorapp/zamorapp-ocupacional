-- Seguimiento privado en la misma fila y transacción que la consulta.
-- Sin valores iniciales ni reescritura de historias anteriores. No se modifica
-- el catálogo de diagnósticos, el texto CIE-10 ni la tabla de aptitud laboral.
alter table clinico.consultas add column if not exists seguimiento_dx jsonb;
do $$
begin
  if not exists (select from pg_constraint where conrelid='clinico.consultas'::regclass and conname='seguimiento_dx_estructura') then
    alter table clinico.consultas add constraint seguimiento_dx_estructura check (
      seguimiento_dx is null or (
        jsonb_typeof(seguimiento_dx) = 'object'
        and seguimiento_dx ? 'notas' and jsonb_typeof(seguimiento_dx->'notas') = 'array'
        and (seguimiento_dx - 'notas' - 'fuente') = '{}'::jsonb
        and pg_column_size(seguimiento_dx) <= 65536
        and (seguimiento_dx->'fuente' is null or seguimiento_dx->'fuente' = 'null'::jsonb or (
          jsonb_typeof(seguimiento_dx->'fuente') = 'object'
          and (seguimiento_dx->'fuente') ?& array['id','revision','fecha','revisada']
          and jsonb_typeof(seguimiento_dx#>'{fuente,revisada}') = 'boolean'
          and (seguimiento_dx#>>'{fuente,id}')::uuid <> id
          and (seguimiento_dx#>>'{fuente,revision}')::integer > 0
          and (seguimiento_dx#>>'{fuente,fecha}')::date <= fecha
        ))
      ) is true
    );
  end if;
end $$;

-- Actualizar la proyección clínica manteniendo el filtro de importes.
select clinico.actualizar_vista_consultas();

do $$
declare
  objeto regprocedure := 'public.guardar_consulta(uuid,jsonb,jsonb,jsonb,jsonb,boolean)'::regprocedure;
  v_def text := pg_get_functiondef(objeto);
begin
  if (select prosecdef from pg_proc where oid=objeto) or has_function_privilege('anon', objeto, 'execute') then
    raise exception 'Revisar el acceso al guardado clínico';
  end if;
  if position('seguimiento_dx = case' in v_def) > 0 then return; end if;
  if array_length(string_to_array(v_def, '  with nuevos as ('), 1) is distinct from 2
    or array_length(string_to_array(v_def, '    fecha = v_fecha,'), 1) is distinct from 2 then
    raise exception 'Revisar el guardado de diagnósticos antes de aplicar la migración';
  end if;
  v_def := replace(v_def, '  with nuevos as (',
$validar$  -- El id de origen solo aporta contexto clínico, nunca permisos.
  if p_consulta ? 'seguimiento_dx' then
    if p_consulta#>>'{seguimiento_dx,fuente,id}' is not null and not exists (
      select from clinico.consultas o join clinico.consultas destino on destino.id=p_id
       where o.id=(p_consulta#>>'{seguimiento_dx,fuente,id}')::uuid
         and o.id <> p_id and o.org_id=destino.org_id and o.trabajador_id=destino.trabajador_id
         and o.empresa_id=destino.empresa_id and o.estado in ('cerrada','firmada')
         and (o.fecha<v_fecha or (o.fecha=v_fecha and o.hora_inicio<destino.hora_inicio))
         and o.revision=(p_consulta#>>'{seguimiento_dx,fuente,revision}')::integer
         and o.fecha=(p_consulta#>>'{seguimiento_dx,fuente,fecha}')::date
    ) then raise exception 'Revisa la consulta de origen antes de guardar la revaloración.'; end if;
    if exists (select from jsonb_array_elements(p_consulta#>'{seguimiento_dx,notas}') as n
        where jsonb_typeof(n) is distinct from 'object' or jsonb_typeof(n->'clave') is distinct from 'string'
           or jsonb_typeof(n->'texto') is distinct from 'string' or length(n->>'texto') not between 1 and 600
           or (n - 'clave' - 'texto') <> '{}'::jsonb) then
      raise exception 'Revisa las notas de los diagnósticos.';
    end if;
  end if;
  with nuevos as ($validar$);
  execute replace(v_def, '    fecha = v_fecha,',
$guardar$    fecha = v_fecha,
    seguimiento_dx = case when p_consulta ? 'seguimiento_dx'
      then nullif(p_consulta->'seguimiento_dx', 'null'::jsonb) else seguimiento_dx end,$guardar$);
end $$;

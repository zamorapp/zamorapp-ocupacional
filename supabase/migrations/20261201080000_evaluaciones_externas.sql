alter table clinico.consultas
  add column profesional_externo text,
  add column proyecto_externo_id uuid,
  add column precio_externo_usd numeric(12,2),
  add constraint consulta_externa_proyecto_fk foreign key (org_id,empresa_id,proyecto_externo_id)
    references public.proyectos_empresa(org_id,empresa_id,id),
  add constraint consulta_externa_datos check (
    (profesional_externo is not null or (proyecto_externo_id is null and precio_externo_usd is null))
    and (precio_externo_usd is null or precio_externo_usd > 0)
  );
create index consultas_proyecto_externo on clinico.consultas(proyecto_externo_id,fecha)
  where proyecto_externo_id is not null;
select public.vistas_al_dia();

-- Se vincula el PDF privado existente en la misma transacción que el borrador.
create function public.registrar_evaluacion_externa(
  p_trabajador uuid,p_adjunto uuid,p_fecha date,p_profesional text,p_hallazgos text,
  p_proyecto uuid default null,p_precio numeric default null
) returns uuid language plpgsql set search_path = '' as $$
declare
  t record;
  a record;
  c record;
  motivo uuid;
  resultado uuid;
  profesional text := btrim(coalesce(p_profesional,''));
  hallazgos text := btrim(coalesce(p_hallazgos,''));
begin
  select w.id,w.org_id,w.empresa_id,w.estado,w.puesto_id,w.dependencia_id into t
  from public.trabajadores w where w.id=p_trabajador;
  if not found or auth.uid() is null or not public.es_clinico(t.org_id)
    or coalesce(public.mi_rol(t.org_id)::text,'') not in ('administrador','gerente_medico','medico')
    or not public.puede_ver_empresa(t.org_id,t.empresa_id) then
    raise exception 'No tienes acceso clínico para registrar esta evaluación.' using errcode='42501';
  end if;
  if p_fecha is null or p_fecha > public.hoy_caracas() or p_fecha < date '2000-01-01'
    or char_length(profesional) not between 1 and 160 or char_length(hallazgos) not between 1 and 6000
    or (p_precio is not null and (not p_precio between 0.01 and 99999999 or p_precio<>round(p_precio,2))) then
    raise exception 'Revisa la fecha, el profesional, la transcripción y el importe.' using errcode='22023';
  end if;
  if p_precio is not null and not public.puede_facturar(t.org_id) then
    raise exception 'Tu cuenta no puede registrar el importe para facturación.' using errcode='42501';
  end if;
  if p_proyecto is not null and not exists (
    select from public.proyectos_empresa p
    where p.id=p_proyecto and p.org_id=t.org_id and p.empresa_id=t.empresa_id
      and p.desde<=p_fecha and (p.hasta is null or p_fecha<p.hasta)
  ) then
    raise exception 'El contrato debe corresponder a la empresa y estar vigente en la fecha indicada.' using errcode='22023';
  end if;
  select x.id,x.consulta_id into a from clinico.adjuntos x
  where x.id=p_adjunto and x.org_id=t.org_id and x.trabajador_id=t.id and x.tipo_mime='application/pdf' and x.tamano>0
  for update;
  if not found then raise exception 'Selecciona un PDF de este expediente.' using errcode='22023'; end if;

  select i.id into motivo from public.lista_items i
  where i.lista='motivo_consulta' and i.codigo='EXT' and i.activo
    and (i.org_id=t.org_id or i.org_id is null)
  order by (i.org_id is not null) desc,i.orden,i.id limit 1;
  if motivo is null then raise exception 'Activa el motivo Consulta externa antes de continuar.' using errcode='22023'; end if;

  if a.consulta_id is not null then
    select q.id,q.fecha,q.estado,q.profesional_externo,q.proyecto_externo_id,q.precio_externo_usd,
      q.consulta_rapida,m.codigo motivo
    into c from clinico.consultas q left join public.lista_items m on m.id=q.motivo_id
    where q.id=a.consulta_id and q.trabajador_id=t.id and q.org_id=t.org_id and q.empresa_id=t.empresa_id
    for update of q;
    if not found or c.fecha<>p_fecha or c.estado<>'borrador' or c.motivo is distinct from 'EXT' or c.consulta_rapida then
      raise exception 'El PDF ya pertenece a otra consulta. Revisa su fecha y su motivo.' using errcode='22023';
    end if;
    if c.profesional_externo is not null then
      if (c.profesional_externo,c.proyecto_externo_id,c.precio_externo_usd)
        is not distinct from (profesional,p_proyecto,p_precio) then return c.id; end if;
      raise exception 'El PDF ya tiene una evaluación externa registrada.' using errcode='22023';
    end if;
    update clinico.consultas q
      set profesional_externo=profesional,proyecto_externo_id=p_proyecto,precio_externo_usd=p_precio,
          motivo_texto=coalesce(nullif(btrim(q.motivo_texto),''),'Evaluación externa documentada'),
          enfermedad_actual=coalesce(nullif(btrim(q.enfermedad_actual),''),hallazgos)
      where q.id=c.id;
    return c.id;
  end if;

  insert into clinico.consultas(org_id,empresa_id,trabajador_id,fecha,motivo_id,puesto_id,dependencia_id,
    motivo_texto,enfermedad_actual,profesional_externo,proyecto_externo_id,precio_externo_usd,estado)
  values(t.org_id,t.empresa_id,t.id,p_fecha,motivo,t.puesto_id,t.dependencia_id,
    'Evaluación externa documentada',hallazgos,profesional,p_proyecto,p_precio,'borrador')
  returning id into resultado;
  update clinico.adjuntos set consulta_id=resultado where id=a.id;
  if not found then raise exception 'No se pudo vincular el PDF.' using errcode='42501'; end if;
  return resultado;
end $$;
revoke all on function public.registrar_evaluacion_externa(uuid,uuid,date,text,text,uuid,numeric) from public, anon;
grant execute on function public.registrar_evaluacion_externa(uuid,uuid,date,text,text,uuid,numeric) to authenticated;

create function public.consulta_en_ambito_empresa(
  empresa uuid,trabajador uuid,dia date,proyecto_externo uuid,ambito text,unidad uuid
) returns boolean language sql stable set search_path = '' as $$
  select case when proyecto_externo is null
    then public.en_ambito_empresa(empresa,trabajador,dia,ambito,unidad)
    else case ambito
      when 'proyecto' then proyecto_externo=unidad
      when 'consolidado' then true
      when 'sucursal' then public.en_ambito_empresa(empresa,trabajador,dia,ambito,unidad)
      else false
    end
  end
$$;
revoke all on function public.consulta_en_ambito_empresa(uuid,uuid,date,uuid,text,uuid) from public, anon;
grant execute on function public.consulta_en_ambito_empresa(uuid,uuid,date,uuid,text,uuid) to authenticated;

do $reportes$
declare f regprocedure;
  cuerpo text;
  actualizado text;
begin
  foreach f in array array[
    'public.vigilancia_ambito_empresa(uuid,date,date,text,uuid)'::regprocedure,
    'public.reporte_vigilancia(uuid,date,date)'::regprocedure,
    'public.vigilancia_series(uuid,date,date)'::regprocedure,
    'public.vigilancia_complemento(uuid,date,date)'::regprocedure,
    'public.vigilancia_legal(uuid,date,date)'::regprocedure,
    'public.reporte_indicadores(text,uuid,date,date,jsonb)'::regprocedure,
    'public.reporte_listado(text,uuid,date,date,jsonb)'::regprocedure,
    'public.reporte_enfermeria(text,uuid,date,date,jsonb)'::regprocedure,
    'public.indices_accidentalidad(uuid,date,date)'::regprocedure
  ] loop
    cuerpo := pg_get_functiondef(f);
    actualizado := replace(cuerpo,'public.en_ambito_empresa(q.empresa_id,q.trabajador_id,q.fecha,',
      'public.consulta_en_ambito_empresa(q.empresa_id,q.trabajador_id,q.fecha,q.proyecto_externo_id,');
    if f='public.vigilancia_ambito_empresa(uuid,date,date,text,uuid)'::regprocedure and actualizado=cuerpo then
      raise exception 'Cambió la fuente de vigilancia por ámbito';
    end if;
    actualizado := replace(actualizado, 'from public.reposos q where public.en_ambito_empresa(',
      'from public.reposos q where not exists (select from public.consultas ext where ext.id=q.consulta_id and ext.proyecto_externo_id is not null) and public.en_ambito_empresa(');
    if actualizado<>cuerpo then execute actualizado; end if;
  end loop;
end $reportes$;

-- Facturación muestra el acto documentado, con su propia fecha e importe. La consulta conserva su estado clínico.
create or replace view public.atenciones with (security_invoker = false) as
  select c.id,c.org_id,c.empresa_id,c.trabajador_id,c.fecha,
    case when c.precio_externo_usd is not null and c.estado='borrador' then 'cerrada' else c.estado end as estado,
    c.tipo,c.motivo_id,m.nombre as motivo,m.codigo as motivo_codigo,
    t.nombres || ' ' || t.apellidos as paciente,t.cedula,p.nombre as cargo,
    a.clasificacion as aptitud,
    (select ci.cobro_id from public.cobro_items ci where ci.consulta_id=c.id limit 1) as cobro_id,
    pro.id as proyecto_id,pro.contrato,c.precio_externo_usd
  from clinico.consultas c
  join public.trabajadores t on t.id=c.trabajador_id
  left join public.lista_items m on m.id=c.motivo_id
  left join public.puestos p on p.id=c.puesto_id
  left join clinico.aptitudes a on a.consulta_id=c.id
  left join public.asignaciones_empresa amb on amb.trabajador_id=c.trabajador_id and amb.empresa_id=c.empresa_id
    and daterange(amb.desde,amb.hasta,'[)') @> c.fecha
  left join public.proyectos_empresa pro on pro.id=coalesce(c.proyecto_externo_id,amb.proyecto_id)
    and pro.org_id=c.org_id and pro.empresa_id=c.empresa_id
  where not c.consulta_rapida
    and (c.precio_externo_usd is null or exists (
      select from clinico.adjuntos da where da.consulta_id=c.id and da.trabajador_id=c.trabajador_id
        and da.org_id=c.org_id and da.tipo_mime='application/pdf'
    ))
    and public.puede_ver_empresa(c.org_id,c.empresa_id)
    and (public.puede_facturar(c.org_id) or public.es_clinico(c.org_id));

-- Valida el renglón también si el cliente que lo intenta guarda una pantalla anterior.
create function clinico.validar_cobro_evaluacion_externa()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  origen record;
begin
  if new.consulta_id is null then return new; end if;
  select c.org_id,c.empresa_id,c.trabajador_id,c.precio_externo_usd into origen
  from clinico.consultas c where c.id=new.consulta_id for share;
  if origen.precio_externo_usd is null then return new; end if;
  if new.org_id is distinct from origen.org_id
    or new.cantidad is distinct from 1::numeric
    or new.precio_usd is distinct from origen.precio_externo_usd
    or not exists (select from public.cobros cb where cb.id=new.cobro_id
      and cb.org_id=origen.org_id and cb.empresa_id=origen.empresa_id)
    or not exists (select from clinico.adjuntos a where a.consulta_id=new.consulta_id
      and a.org_id=origen.org_id and a.trabajador_id=origen.trabajador_id and a.tipo_mime='application/pdf') then
    raise exception 'La evaluación externa requiere su PDF, empresa e importe registrados.' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function clinico.validar_cobro_evaluacion_externa() from public,anon,authenticated;
create trigger validar_cobro_evaluacion_externa before insert or update of consulta_id,cobro_id,org_id,cantidad,precio_usd
  on public.cobro_items for each row execute function clinico.validar_cobro_evaluacion_externa();
-- Reemplaza renglones en una sola transacción. Un rechazo no elimina los renglones anteriores.
create function public.reemplazar_renglones_cobro(p_cobro uuid,p_items jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  c record;
begin
  select b.id,b.org_id,b.empresa_id,b.estado into c from public.cobros b where b.id=p_cobro for update;
  if not found or auth.uid() is null or not public.puede_facturar(c.org_id)
    or not public.puede_ver_empresa(c.org_id,c.empresa_id) or c.estado<>'borrador' then
    raise exception 'Solo puedes editar los renglones de una nota en borrador a tu alcance.' using errcode='42501';
  end if;
  delete from public.cobro_items where cobro_id=c.id;
  insert into public.cobro_items(cobro_id,org_id,servicio_id,consulta_id,descripcion,detalle,cantidad,precio_usd,orden)
  select c.id,c.org_id,r.servicio_id,r.consulta_id,r.descripcion,r.detalle,r.cantidad,r.precio_usd,r.orden
  from jsonb_to_recordset(p_items) as r(servicio_id uuid,consulta_id uuid,descripcion text,detalle text,cantidad numeric,precio_usd numeric,orden int);
end $$;
revoke all on function public.reemplazar_renglones_cobro(uuid,jsonb) from public,anon;
grant execute on function public.reemplazar_renglones_cobro(uuid,jsonb) to authenticated;
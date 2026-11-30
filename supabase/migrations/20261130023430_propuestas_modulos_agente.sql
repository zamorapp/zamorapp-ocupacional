-- Propuestas individuales de trabajo. La decisión nunca ejecuta una operación clínica o externa.
create table public.agentes_gestiones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones on delete cascade,
  titular uuid not null,
  llave_id uuid not null,
  agente text not null,
  referencia uuid not null,
  operacion text not null,
  requiere_clinico boolean not null,
  empresa_id uuid references public.empresas on delete cascade,
  trabajador_id uuid references public.trabajadores on delete cascade,
  empresa_destino_id uuid references public.empresas on delete cascade,
  contrato text,
  correo_destino text,
  documento text,
  detalle text not null check (length(detalle) between 1 and 4000),
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','descartada','completada')),
  creado_en timestamptz not null default public.ahora(),
  decidido_en timestamptz,
  completado_en timestamptz,
  unique(llave_id, referencia)
);
create index agentes_gestiones_bandeja on public.agentes_gestiones(org_id,titular,estado,creado_en);
create index agentes_gestiones_empresa on public.agentes_gestiones(empresa_id);
create index agentes_gestiones_trabajador on public.agentes_gestiones(trabajador_id);
create index agentes_gestiones_empresa_destino on public.agentes_gestiones(empresa_destino_id);
alter table public.agentes_gestiones enable row level security;
revoke all on public.agentes_gestiones from public, anon, authenticated;
grant select on public.agentes_gestiones to authenticated;
create policy gestiones_del_titular on public.agentes_gestiones for select to authenticated
 using (titular = (select auth.uid()) and org_id = any ((select public.orgs_con('{administrador}',p_sin_limite=>true))::uuid[])
   and (not requiere_clinico or org_id = any ((select public.orgs_con('{administrador}', p_clinico => true, p_sin_limite => true))::uuid[])));

create function public.agente_gestion_modulo(k public.agentes_llaves, d jsonb, ensayo boolean, consultar boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare
  ref uuid := public.agente_uuid(d,'referencia');
  oper text := d->>'operacion';
  detalle text := btrim(d->>'detalle');
  ambito text;
  permiso text;
  empresa uuid := public.agente_uuid(d,'empresa_id');
  trabajador uuid := public.agente_uuid(d,'trabajador_id');
  destino uuid := public.agente_uuid(d,'empresa_destino_id');
  contrato text := upper(btrim(d->>'contrato'));
  correo text := lower(btrim(d->>'correo_destino'));
  doc text := btrim(d->>'documento');
  fila public.agentes_gestiones;
begin
  if ref is null then perform public.agente_no('Indica la referencia individual de esta propuesta.'); end if;
  if consultar then
    if d - 'referencia' <> '{}' then perform public.agente_no('Consulta una referencia por vez.'); end if;
    select * into fila from public.agentes_gestiones g
      where g.llave_id=k.id and g.org_id=k.org_id and g.titular=k.creada_por and g.referencia=ref;
    if not found then perform public.agente_no('Propuesta no disponible.'); end if;
    oper := fila.operacion;
  end if;
  select x.ambito,x.permiso into ambito,permiso from (values
    ('editar_ficha','paciente','documentos'),
    ('traslado_empresa','traslado','documentos'),
    ('consulta_borrador','paciente','documentos'),
    ('historia_borrador','paciente','documentos'),
    ('restricciones','paciente','documentos'),
    ('enfermeria','paciente','documentos'),
    ('paraclinicos','paciente','documentos'),
    ('remision','paciente','documentos'),
    ('recepcion_parcial','paciente','documentos'),
    ('referencia','paciente','documentos'),
    ('documentos_paciente','paciente','documentos'),
    ('correo_individual','paciente','documentos'),
    ('bienestar','paciente','documentos'),
    ('accidente','empresa','vigilancia'),
    ('investigacion','empresa','vigilancia'),
    ('riesgo_puesto','empresa','vigilancia'),
    ('ergonomia','empresa','vigilancia'),
    ('psicosocial','empresa','vigilancia'),
    ('inspeccion','empresa','vigilancia'),
    ('proyecto','contrato','vigilancia'),
    ('nomina','empresa','base'),
    ('solicitud_rrhh','empresa','base'),
    ('avisos_rrhh','empresa','base'),
    ('jornada','empresa','base'),
    ('prestador','empresa','documentos'),
    ('facturacion','empresa','cobros'),
    ('configuracion','org','base'),
    ('equipos','org','base'),
    ('restauracion','org','base'),
    ('sincronizacion','org','base')
  ) as x(operacion,ambito,permiso) where x.operacion=oper;
  if not found then perform public.agente_no('Elige una operación del catálogo.'); end if;
  if permiso='documentos' and not public.es_clinico(k.org_id) then perform public.agente_no('Esta gestión requiere acceso clínico del titular.'); end if;
  if (permiso='documentos' and not k.documentos) or (permiso='cobros' and not k.cobros)
    or (permiso='vigilancia' and not k.vigilancia) then perform public.agente_no('La llave no tiene la casilla necesaria.'); end if;
  if not consultar then
    if d - array['referencia','operacion','detalle','empresa_id','trabajador_id','empresa_destino_id','contrato','correo_destino','documento'] <> '{}'
      or jsonb_typeof(d->'detalle') is distinct from 'string' or length(detalle) not between 1 and 4000 then
      perform public.agente_no('Indica una sola gestión con su detalle (hasta 4000 caracteres).');
    end if;
    if oper='correo_individual' then
      if correo is null or length(correo)>254 or correo !~ '^[^ ,;<>@[:space:]]+@[^ ,;<>@[:space:]]+[.][^ ,;<>@[:space:]]+$'
        or doc is null or doc !~ '^[[:alnum:]][[:alnum:]_. -]{0,99}$' then
        perform public.agente_no('Indica un solo correo y una referencia documental individual.');
      end if;
    elsif d ?| array['correo_destino','documento'] then perform public.agente_no('Estos campos son para un correo individual.');
    end if;
    if (ambito <> 'org') <> (empresa is not null) or (ambito in ('paciente','traslado')) <> (trabajador is not null)
      or (ambito='traslado') <> (destino is not null) or (ambito='contrato') <> (contrato is not null) then
      perform public.agente_no('Los identificadores deben corresponder al alcance de la operación.');
    end if;
    if empresa is not null and not exists (select from public.empresas e where e.id=empresa and e.org_id=k.org_id)
      or trabajador is not null and not exists (select from public.trabajadores t where t.id=trabajador and t.org_id=k.org_id and t.empresa_id=empresa)
      or destino is not null and (destino=empresa or not exists (select from public.empresas e where e.id=destino and e.org_id=k.org_id))
      or contrato is not null and contrato !~ '^[A-Z0-9][A-Z0-9-]{0,39}$' then
      perform public.agente_no('Comprueba la empresa, la persona, el destino o el contrato.');
    end if;
    if ensayo then return jsonb_build_object('operacion',oper,'estado','ensayo','ruta','/borradores','_resumen','Ensayo de propuesta individual'); end if;
    insert into public.agentes_gestiones(org_id,titular,llave_id,agente,referencia,operacion,requiere_clinico,empresa_id,trabajador_id,empresa_destino_id,contrato,detalle,correo_destino,documento)
      values(k.org_id,k.creada_por,k.id,k.nombre,ref,oper,permiso='documentos',empresa,trabajador,destino,contrato,detalle,correo,doc)
      on conflict(llave_id,referencia) do nothing returning * into fila;
    if not found then
      select * into strict fila from public.agentes_gestiones g where g.llave_id=k.id and g.referencia=ref;
      if (fila.operacion,fila.empresa_id,fila.trabajador_id,fila.empresa_destino_id,fila.contrato,fila.detalle,fila.correo_destino,fila.documento)
        is distinct from (oper,empresa,trabajador,destino,contrato,detalle,correo,doc) then
        perform public.agente_no('Esa referencia corresponde a otra propuesta.');
      end if;
    end if;
  end if;
  return jsonb_build_object('referencia',ref,'operacion',oper,'estado',fila.estado,'ruta','/borradores','_resumen','Propuesta individual');
end $$;
revoke all on function public.agente_gestion_modulo(public.agentes_llaves,jsonb,boolean,boolean) from public,anon,authenticated;

create function public.decidir_gestion_agente(p_id uuid,p_decision text)
returns text language plpgsql security definer set search_path='' as $$
declare
  fila public.agentes_gestiones;
begin
  if public.es_base_local() or auth.uid() is null or p_decision is null or p_decision not in ('aprobada','descartada','completada') then
    raise exception 'Decisión no disponible.' using errcode='42501';
  end if;
  select * into fila from public.agentes_gestiones g where g.id=p_id and g.titular=auth.uid() for update;
  if not found or not public.agentes_soy_admin(fila.org_id) or (fila.requiere_clinico and not public.es_clinico(fila.org_id)) then
    raise exception 'Propuesta no disponible.' using errcode='42501';
  end if;
  if fila.estado=p_decision then return fila.estado; end if;
  if fila.estado <> (case when p_decision='completada' then 'aprobada' else 'pendiente' end) then
    raise exception 'La propuesta ya cambió de estado.' using errcode='40001';
  end if;
  if p_decision='aprobada' and fila.trabajador_id is not null and not exists
    (select from public.trabajadores t where t.id=fila.trabajador_id and t.org_id=fila.org_id and t.empresa_id=fila.empresa_id) then
    raise exception 'El trabajador cambió de empresa. Descarta la propuesta y prepara otra.' using errcode='40001';
  end if;
  update public.agentes_gestiones set estado=p_decision,
    decidido_en=coalesce(decidido_en,public.ahora()),
    completado_en=case when p_decision='completada' then public.ahora() end where id=p_id;
  return p_decision;
end $$;
revoke all on function public.decidir_gestion_agente(uuid,text) from public,anon;
grant execute on function public.decidir_gestion_agente(uuid,text) to authenticated;

-- Reutiliza la autenticación, permisos, límite de frecuencia y registro de public.agente.
do $$
declare
  def text := replace(pg_get_functiondef('public.agente(text,text,jsonb,boolean)'::regprocedure),chr(13),'');
  cambios text[][] := array[
    array['when v_acc in (''ver_preparados'',','when v_acc in (''ver_gestion'', ''ver_preparados'','],
    array['when v_acc in (''preparar_cambio_cita'',','when v_acc in (''proponer_gestion'', ''preparar_cambio_cita'','],
    array['when ''preparar_cambio_cita'' then','when ''proponer_gestion'' then public.agente_gestion_modulo(k,d,v_ensayo,false)
      when ''ver_gestion'' then public.agente_gestion_modulo(k,d,false,true)
      when ''preparar_cambio_cita'' then'],
    array['Acción desconocida. Las que hay: preparar_cambio_cita,','Acción desconocida. Las que hay: proponer_gestion, ver_gestion, preparar_cambio_cita,']
  ];
  i int;
begin
  for i in 1..array_length(cambios,1) loop
    if (length(def)-length(replace(def,cambios[i][1],'')))/length(cambios[i][1]) <> 1 then raise exception 'Catálogo inesperado en paso %',i; end if;
    def := replace(def,cambios[i][1],cambios[i][2]);
  end loop;
  execute def;
end $$;

-- Las propuestas temporales comparten el plazo ya configurado para borradores del agente.
do $$
declare
  def text := replace(pg_get_functiondef('public.limpieza_correr(boolean)'::regprocedure),chr(13),'');
  punto text := 'clave := ''agentes_borradores''; cantidad := n; bytes := b; return next;';
begin
  if (length(def)-length(replace(def,punto,'')))/length(punto) <> 1 then raise exception 'Cambió la limpieza de borradores'; end if;
  execute replace(def,punto, '
    select n + count(*), b + coalesce(sum(pg_column_size(g.*)),0) into n,b
      from public.agentes_gestiones g where g.creado_en < public.ahora() - public.limpieza_dias(''agentes_borradores'');
    if p_borrar then
      delete from public.agentes_gestiones g where g.creado_en < public.ahora() - public.limpieza_dias(''agentes_borradores'');
    end if;
    ' || punto);
end $$;

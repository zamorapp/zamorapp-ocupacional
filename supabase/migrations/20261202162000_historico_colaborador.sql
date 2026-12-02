-- El historial externo conserva la consulta original y concede lectura de cada PDF de forma explícita.
create table colaboracion.historico_externo (
  adjunto_id uuid primary key references clinico.adjuntos on delete cascade,
  acceso_id uuid not null references colaboracion.accesos on delete cascade,
  asociado_por uuid references auth.users on delete set null,
  asociado_en timestamptz not null default now()
);
alter table colaboracion.historico_externo enable row level security;

create function colaboracion.permite_gestionar(a colaboracion.accesos)
returns boolean language sql stable set search_path = '' as $$
  select auth.uid() is not null
    and public.mi_rol(a.org_id) in ('administrador','gerente_medico')
    and public.es_clinico(a.org_id) and public.puede_ver_empresa(a.org_id,a.empresa_id)
$$;

create function public.externas_para_colaborador(p_acceso uuid)
returns table(adjunto uuid, trabajador text, fecha date, profesional text, documento text)
language sql stable security definer set search_path = '' as $$
  select f.id, concat_ws(' ',t.nombres,t.apellidos), c.fecha,c.profesional_externo,f.nombre
  from colaboracion.accesos a
  join clinico.consultas c on (c.org_id,c.empresa_id,c.proyecto_externo_id)=(a.org_id,a.empresa_id,a.proyecto_id)
  join public.trabajadores t on (t.id,t.org_id,t.empresa_id)=(c.trabajador_id,c.org_id,c.empresa_id)
  join clinico.adjuntos f on (f.consulta_id,f.org_id,f.trabajador_id)=(c.id,c.org_id,c.trabajador_id)
  where a.id=p_acceso and a.activo and a.rol='medico' and colaboracion.permite_gestionar(a)
    and c.profesional_externo is not null and f.tipo_mime='application/pdf' and f.tamano>0
    and not exists (select from colaboracion.historico_externo h where h.adjunto_id=f.id)
  order by c.fecha desc,t.apellidos,t.nombres,f.id limit 100
$$;

create function public.vincular_historico_externo(p_acceso uuid,p_adjuntos uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  a colaboracion.accesos;
  total integer;
  elegibles integer;
begin
  select * into a from colaboracion.accesos where id=p_acceso and activo
    and rol='medico' and proyecto_id is not null for share;
  if not found or not coalesce(colaboracion.permite_gestionar(a),false) then
    raise exception 'Asignación médica fuera de tu alcance.' using errcode='42501';
  end if;
  if not exists (select from auth.users u where u.id=a.usuario_id and u.email_confirmed_at is not null) then
    raise exception 'La cuenta médica debe confirmar su correo.' using errcode='22023';
  end if;
  select count(distinct x) into total from unnest(p_adjuntos) x;
  if total not between 1 and 100 then raise exception 'Marca de 1 a 100 documentos.' using errcode='22023'; end if;
  perform 1 from clinico.adjuntos f where f.id=any(p_adjuntos) order by f.id for update;
  insert into colaboracion.historico_externo(adjunto_id,acceso_id,asociado_por)
  select f.id,a.id,auth.uid()
  from clinico.adjuntos f
  join clinico.consultas c on (c.id,c.org_id,c.trabajador_id)=(f.consulta_id,f.org_id,f.trabajador_id)
  where f.id=any(p_adjuntos) and (c.org_id,c.empresa_id,c.proyecto_externo_id)=(a.org_id,a.empresa_id,a.proyecto_id)
    and c.profesional_externo is not null and f.tipo_mime='application/pdf' and f.tamano>0
  on conflict(adjunto_id) do nothing;
  select count(*) into elegibles
  from colaboracion.historico_externo h join clinico.adjuntos f on f.id=h.adjunto_id
  join clinico.consultas c on (c.id,c.org_id,c.trabajador_id)=(f.consulta_id,f.org_id,f.trabajador_id)
  where h.adjunto_id=any(p_adjuntos) and h.acceso_id=a.id
    and (c.org_id,c.empresa_id,c.proyecto_externo_id)=(a.org_id,a.empresa_id,a.proyecto_id)
    and c.profesional_externo is not null and f.tipo_mime='application/pdf' and f.tamano>0;
  if total<>elegibles then
    raise exception 'Revisa el contrato y los documentos ya vinculados.' using errcode='22023';
  end if;
  return total;
end
$$;

create function colaboracion.historico_visible()
returns table(adjunto uuid, consulta uuid, trabajador_id uuid, alcance uuid, trabajador text,
  fecha date, profesional text, documento text, ruta text, org_id uuid)
language sql stable set search_path = '' as $$
  select f.id,c.id,t.id,a.id,concat_ws(' ',t.nombres,t.apellidos),c.fecha,c.profesional_externo,f.nombre,f.ruta,c.org_id
  from colaboracion.alcances() a join colaboracion.historico_externo h on h.acceso_id=a.id
  join clinico.adjuntos f on f.id=h.adjunto_id
  join clinico.consultas c on (c.id,c.org_id,c.trabajador_id)=(f.consulta_id,f.org_id,f.trabajador_id)
    and (c.org_id,c.empresa_id,c.proyecto_externo_id)=(a.org_id,a.empresa_id,a.proyecto_id)
  join public.trabajadores t on (t.id,t.org_id,t.empresa_id)=(c.trabajador_id,c.org_id,c.empresa_id)
  where a.rol='medico' and c.profesional_externo is not null
    and f.tipo_mime='application/pdf' and f.tamano>0
$$;

create function public.historico_externo_colaborador(p_alcance uuid)
returns table(adjunto uuid,trabajador text,fecha date,profesional text,documento text)
language sql stable security definer set search_path = '' as $$
  select h.adjunto,h.trabajador,h.fecha,h.profesional,h.documento
  from colaboracion.historico_visible() h where h.alcance=p_alcance
  order by h.fecha desc,h.trabajador,h.adjunto limit 100
$$;

create function public.abrir_historico_externo(p_adjunto uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare h record;
begin
  select * into h from colaboracion.historico_visible() x where x.adjunto=p_adjunto;
  if not found then return null; end if;
  insert into public.accesos(org_id,trabajador_id,consulta_id,usuario_id)
    values(h.org_id,h.trabajador_id,h.consulta,auth.uid());
  return h.ruta;
end
$$;

create function public.puede_leer_pdf_externo_colaborador(p_ruta text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from colaboracion.historico_visible() h where h.ruta=p_ruta)
$$;

revoke all on function public.externas_para_colaborador(uuid), public.vincular_historico_externo(uuid,uuid[]),
  public.historico_externo_colaborador(uuid), public.abrir_historico_externo(uuid),
  public.puede_leer_pdf_externo_colaborador(text) from public,anon;
grant execute on function public.externas_para_colaborador(uuid), public.vincular_historico_externo(uuid,uuid[]),
  public.historico_externo_colaborador(uuid), public.abrir_historico_externo(uuid),
  public.puede_leer_pdf_externo_colaborador(text) to authenticated;

create policy pdf_externo_colaborador on storage.objects for select to authenticated
 using (bucket_id='adjuntos' and public.puede_leer_pdf_externo_colaborador(name));

-- La excepción para el PDF vinculado es de lectura. Las escrituras conservan el alcance previo.
drop policy adjuntos_empresa on storage.objects;
create policy adjuntos_empresa on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'adjuntos'
    or public.ve_trabajador(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid)
    or public.puede_leer_pdf_externo_colaborador(name));
create policy adjuntos_empresa_insertar on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'adjuntos'
    or public.ve_trabajador(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));
create policy adjuntos_empresa_actualizar on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'adjuntos'
    or public.ve_trabajador(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid))
  with check (bucket_id <> 'adjuntos'
    or public.ve_trabajador(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));
create policy adjuntos_empresa_borrar on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'adjuntos'
    or public.ve_trabajador(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));

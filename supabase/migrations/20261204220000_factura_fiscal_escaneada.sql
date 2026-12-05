-- Un original escaneado por factura. El acceso externo se concede expresamente por usuario.
create schema if not exists fiscal_privado;
revoke all on schema fiscal_privado from public, anon, authenticated;
grant usage on schema fiscal_privado to authenticated;

create table public.facturas_fiscales (
  cobro_id uuid primary key references public.cobros(id),
  org_id uuid not null references public.organizaciones(id),
  empresa_id uuid not null references public.empresas(id),
  numero text not null,
  periodo date not null,
  ruta text not null unique,
  tipo text not null check (tipo in ('application/pdf','image/jpeg','image/png')),
  creado_en timestamptz not null default public.ahora()
);
create index facturas_fiscales_org_idx on public.facturas_fiscales(org_id);
create index facturas_fiscales_empresa_idx on public.facturas_fiscales(empresa_id);

create table fiscal_privado.destinatarios (
  cobro_id uuid not null references public.facturas_fiscales(cobro_id),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  autorizado_en timestamptz not null default public.ahora(),
  primary key (cobro_id, usuario_id)
);
alter table public.facturas_fiscales enable row level security;
alter table fiscal_privado.destinatarios enable row level security;
revoke all on public.facturas_fiscales from public, anon, authenticated;
grant select on public.facturas_fiscales to authenticated;
revoke all on fiscal_privado.destinatarios from public, anon, authenticated;

create function fiscal_privado.gestiona(org uuid, empresa uuid)
returns boolean language sql stable set search_path = '' as $$
  select auth.uid() is not null and coalesce(public.mi_rol(org) in ('administrador','gerente_medico'), false)
    and public.puede_ver_empresa(org, empresa)
$$;

create function fiscal_privado.puede_descargar(p_id uuid, p_org uuid, p_empresa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select fiscal_privado.gestiona(p_org, p_empresa) or exists (
    select 1 from fiscal_privado.destinatarios d join public.miembros m
      on m.usuario_id = d.usuario_id and m.org_id = p_org
    where d.cobro_id = p_id and d.usuario_id = auth.uid() and m.activo
      and m.rol = 'gerente_empresa' and p_empresa = any(m.empresas_permitidas)
      and d.autorizado_en > public.ahora() - interval '12 months'
  )
$$;
revoke all on function fiscal_privado.puede_descargar(uuid,uuid,uuid) from public, anon;
grant execute on function fiscal_privado.puede_descargar(uuid,uuid,uuid) to authenticated;
create policy facturas_fiscales_leer on public.facturas_fiscales for select to authenticated
  using (fiscal_privado.puede_descargar(cobro_id, org_id, empresa_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('facturas-fiscales','facturas-fiscales',false,4194304,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create function fiscal_privado.ruta_permitida(p_ruta text, escritura boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.cobros c
    where c.id::text = split_part(p_ruta,'/',2) and c.org_id::text = split_part(p_ruta,'/',1)
      and p_ruta ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
      and ((not escritura and fiscal_privado.gestiona(c.org_id,c.empresa_id))
        or (escritura and fiscal_privado.gestiona(c.org_id,c.empresa_id)
          and c.estado in ('emitida','pagada') and c.tipo = 'cobro'
          and nullif(btrim(c.numero_factura_fiscal),'') is not null
          and not exists (select 1 from public.facturas_fiscales f where f.cobro_id = c.id))
        or (not escritura and exists (select 1 from public.facturas_fiscales f
          where f.ruta = p_ruta and f.cobro_id = c.id and fiscal_privado.puede_descargar(f.cobro_id,f.org_id,f.empresa_id))))
  )
$$;
revoke all on function fiscal_privado.ruta_permitida(text,boolean) from public, anon;
grant execute on function fiscal_privado.ruta_permitida(text,boolean) to authenticated;
create policy facturas_fiscales_storage_leer on storage.objects for select to authenticated
  using (bucket_id = 'facturas-fiscales' and fiscal_privado.ruta_permitida(name,false));
create policy facturas_fiscales_storage_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'facturas-fiscales' and fiscal_privado.ruta_permitida(name,true));
create policy facturas_fiscales_storage_limpiar on storage.objects for delete to authenticated
  using (bucket_id = 'facturas-fiscales' and fiscal_privado.ruta_permitida(name,true));

create function fiscal_privado.registrar(p_cobro uuid, p_ruta text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not fiscal_privado.ruta_permitida(p_ruta,true)
     or split_part(p_ruta,'/',2) <> p_cobro::text
     or not exists (select 1 from storage.objects where bucket_id='facturas-fiscales' and name=p_ruta)
  then raise exception 'No se encontró un escaneo aprobado para esta factura.'; end if;
  insert into public.facturas_fiscales(cobro_id,org_id,empresa_id,numero,periodo,ruta,tipo)
  select id,org_id,empresa_id,numero_factura_fiscal,coalesce(hasta,fecha),p_ruta,
    case right(p_ruta,3) when 'pdf' then 'application/pdf' when 'jpg' then 'image/jpeg' else 'image/png' end
  from public.cobros where id=p_cobro and tipo='cobro' and estado in ('emitida','pagada');
  if not found then raise exception 'La factura cambió antes de registrar el escaneo.'; end if;
end $$;

create function fiscal_privado.elegibles(p_cobro uuid)
returns table (usuario uuid, nombre text, compartida boolean)
language sql stable security definer set search_path = '' as $$
  select m.usuario_id, coalesce(nullif(p.nombre_completo,''),u.email,'Cuenta de empresa'),
    exists (select 1 from fiscal_privado.destinatarios d where d.cobro_id=f.cobro_id and d.usuario_id=m.usuario_id
      and d.autorizado_en > public.ahora() - interval '12 months')
  from public.facturas_fiscales f
  join public.miembros m on m.org_id=f.org_id
  join auth.users u on u.id=m.usuario_id
  left join public.perfiles p on p.id=m.usuario_id
  where f.cobro_id=p_cobro and fiscal_privado.gestiona(f.org_id,f.empresa_id)
    and m.activo and m.rol='gerente_empresa' and f.empresa_id=any(m.empresas_permitidas)
  order by 2,1
$$;

create function fiscal_privado.compartir(p_cobro uuid,p_usuarios uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare f public.facturas_fiscales%rowtype;
begin
  select * into f from public.facturas_fiscales where cobro_id=p_cobro for update;
  if not found or not fiscal_privado.gestiona(f.org_id,f.empresa_id) then raise exception 'Factura no disponible.'; end if;
  if p_usuarios is null or cardinality(p_usuarios)>100 or exists (
    select 1 from unnest(p_usuarios) u where not exists (select 1 from fiscal_privado.elegibles(p_cobro) e where e.usuario=u)
  ) then raise exception 'Uno de los destinatarios no tiene una sesión activa en esta empresa.'; end if;
  delete from fiscal_privado.destinatarios where cobro_id=p_cobro and not (usuario_id=any(p_usuarios));
  with nuevos as (
    insert into fiscal_privado.destinatarios(cobro_id,usuario_id)
    select distinct p_cobro,u from unnest(p_usuarios) u
    on conflict(cobro_id,usuario_id) do update set autorizado_en=excluded.autorizado_en
      where fiscal_privado.destinatarios.autorizado_en <= public.ahora() - interval '12 months'
    returning usuario_id
  )
  insert into public.notificaciones(org_id,usuario_id,empresa_id,titulo,texto,enlace)
  select f.org_id,usuario_id,f.empresa_id,'Factura de honorarios disponible',
    'OcupaVida compartió una factura de honorarios de '||to_char(f.periodo,'MM/YYYY')||'.',
    '/portal/facturas' from nuevos;
end $$;

revoke all on function fiscal_privado.registrar(uuid,text), fiscal_privado.elegibles(uuid), fiscal_privado.compartir(uuid,uuid[]) from public, anon;
grant execute on function fiscal_privado.registrar(uuid,text), fiscal_privado.elegibles(uuid), fiscal_privado.compartir(uuid,uuid[]) to authenticated;
create function public.registrar_factura_fiscal(p_cobro uuid,p_ruta text)
returns void language sql set search_path = '' as $$select fiscal_privado.registrar(p_cobro,p_ruta)$$;
create function public.destinatarios_factura_fiscal(p_cobro uuid)
returns table(usuario uuid,nombre text,compartida boolean) language sql stable set search_path = '' as $$select * from fiscal_privado.elegibles(p_cobro)$$;
create function public.compartir_factura_fiscal(p_cobro uuid,p_usuarios uuid[])
returns void language sql set search_path = '' as $$select fiscal_privado.compartir(p_cobro,p_usuarios)$$;
revoke all on function public.registrar_factura_fiscal(uuid,text), public.destinatarios_factura_fiscal(uuid), public.compartir_factura_fiscal(uuid,uuid[]) from public, anon;
grant execute on function public.registrar_factura_fiscal(uuid,text), public.destinatarios_factura_fiscal(uuid), public.compartir_factura_fiscal(uuid,uuid[]) to authenticated;

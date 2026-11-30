-- Evidencia por documento de un paquete. «PDF entregado» significa que el servidor
-- preparó una respuesta de descarga. El guardado en el teléfono depende del navegador.
create table public.acuses_documentos_trabajador (
  enlace_id uuid primary key references public.enlaces_trabajador on delete cascade,
  recibido_en timestamptz,
  pdf_entregado_en timestamptz,
  check (recibido_en is not null or pdf_entregado_en is not null)
);
alter table public.acuses_documentos_trabajador enable row level security;
revoke all on public.acuses_documentos_trabajador from public,anon,authenticated;
grant select on public.acuses_documentos_trabajador to authenticated;
create policy acuses_personal_autorizado on public.acuses_documentos_trabajador for select to authenticated
using (exists (select from public.enlaces_trabajador e where e.id = enlace_id));

create function public.entregar_documento_trabajador(p_token text, p_documento text, p_cedula text, p_accion text)
returns table (nombre text, contenido_base64 text, error text)
language plpgsql security definer set search_path = '' as $$
declare
  resultado record;
  enlace uuid;
begin
  if p_accion is null or p_accion not in ('descargar','confirmar') then
    return query select null::text, null::text, 'no_disponible'::text;
    return;
  end if;
  -- La rutina existente comprueba documento seleccionado, token, cédula, bloqueo y revocación.
  select r.* into resultado from public.abrir_enlace_trabajador(p_token,p_documento,p_cedula,null) r;
  if not found or resultado.error is not null or resultado.contenido_base64 is null then
    return query select null::text, null::text, coalesce(resultado.error,'no_disponible');
    return;
  end if;
  select e.id into enlace from public.enlaces_trabajador e
  where e.token_hash = sha256(convert_to(p_token || ':' || p_documento,'UTF8')) and e.revocado_en is null
    and e.vence >= public.ahora() for update;
  if enlace is null then
    return query select null::text, null::text, 'no_disponible'::text;
    return;
  end if;
  insert into public.acuses_documentos_trabajador (enlace_id,recibido_en,pdf_entregado_en)
  values (enlace,case when p_accion = 'confirmar' then public.ahora() end,case when p_accion = 'descargar' then public.ahora() end)
  on conflict (enlace_id) do update set
    recibido_en = coalesce(acuses_documentos_trabajador.recibido_en,excluded.recibido_en),
    pdf_entregado_en = coalesce(acuses_documentos_trabajador.pdf_entregado_en,excluded.pdf_entregado_en);
  return query select resultado.nombre::text,
    case when p_accion = 'descargar' then resultado.contenido_base64::text end, null::text;
end $$;
revoke all on function public.entregar_documento_trabajador(text,text,text,text) from public;
grant execute on function public.entregar_documento_trabajador(text,text,text,text) to anon, authenticated;

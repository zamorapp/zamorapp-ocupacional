begin;
set local request.jwt.claims='{"aal":"aal2"}';
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
insert into auth.users (id,email,email_confirmed_at) values
 ('29400000-0000-0000-0000-000000000001','doctor-documentos@example.invalid',now()),
 ('29400000-0000-0000-0000-000000000002','otro-doctor@example.invalid',now());
insert into public.perfiles(id,nombre_completo,cedula,mpps,firma_url,mostrar_firma) values
 ('29400000-0000-0000-0000-000000000001','Médico ficticio','V-99001','1000','data:image/png;base64,AAAA',true)
 on conflict(id) do update set nombre_completo=excluded.nombre_completo, cedula=excluded.cedula, mpps=excluded.mpps,
 firma_url=excluded.firma_url,mostrar_firma=true;
insert into public.lista_items(id,org_id,lista,codigo,nombre,grupo) values
 ('29400000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000001','motivo_consulta','QA-P','Evaluación ficticia','preventivo'),
 ('29400000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000001','motivo_consulta','QA-G','Medicina general ficticia','no_preventivo');
set local role authenticated;
select public.asignar_colaborador('doctor-documentos@example.invalid','20000000-0000-0000-0000-00000000000a',null,'medico') as acceso \gset
select public.asignar_colaborador('otro-doctor@example.invalid','20000000-0000-0000-0000-00000000000a',null,'medico') as ajeno \gset
set local request.jwt.claim.sub='29400000-0000-0000-0000-000000000001';
select public.guardar_practica_colaborador(:'acceso','30000000-0000-0000-0000-00000000000a',null,
  '29400000-0000-0000-0000-000000000011','Motivo ficticio','Evaluación ficticia',null,'Indicaciones ficticias',true,
  'elegible',null,'[{"medicina":"Ficticio"}]',null,null) as consulta \gset
select 'consulta cerrada no se emite hasta firmar (debe 0): '||(public.cargar_documento_colaborador(:'consulta') is not null)::int;
select public.firmar_consulta_colaborador(:'consulta');
select 'consulta firmada conserva tratamiento y aptitud (debe 1): '||(
  public.cargar_documento_colaborador(:'consulta') #>> '{aptitud,clasificacion}'='elegible'
  and public.cargar_documento_colaborador(:'consulta') #>> '{consulta,tratamiento,0,medicina}'='Ficticio'
)::int;
select set_config('qa.consulta',:'consulta',true);
select set_config('qa.acceso',:'acceso',true);
do $$
begin
  begin
    perform public.guardar_practica_colaborador(current_setting('qa.acceso')::uuid,'30000000-0000-0000-0000-00000000000a',null,
      '29400000-0000-0000-0000-000000000012','Motivo ficticio','Evaluación ficticia',null,null,true,'elegible',null,null,null,null);
    raise exception 'FALLA: Medicina general registró una aptitud ocupacional';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='29400000-0000-0000-0000-000000000002';
select 'otro médico no abre documentos aunque cubra la misma empresa (debe 0): '||(public.cargar_documento_colaborador(:'consulta') is not null)::int;
select 'el médico no puede ver el módulo de gerencia (debe 0): '||count(*) from
  public.actividad_medicos_colaboradores('20000000-0000-0000-0000-00000000000a',public.hoy_caracas(),public.hoy_caracas());
do $$
begin
  begin
    perform public.firmar_consulta_colaborador(current_setting('qa.consulta')::uuid);
    raise exception 'FALLA: un médico firma la consulta de otro';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'gerencia consulta esos documentos con autor médico (debe 1): '||(public.cargar_documento_colaborador(:'consulta') #>> '{medico,nombre_completo}'='Médico ficticio')::int;
select 'la lectura de gerencia queda en auditoría (debe 1): '||count(*) from public.accesos
where consulta_id=:'consulta' and usuario_id='00000000-0000-0000-0000-0000000000a1';
select 'el filtro de gerencia encuentra exactamente esa asignación (debe 1): '||count(*) from
  public.actividad_medicos_colaboradores('20000000-0000-0000-0000-00000000000a',public.hoy_caracas(),public.hoy_caracas(),:'acceso');
select public.cambiar_modulos_colaborador(:'acceso',array['documentos']);
set local request.jwt.claim.sub='29400000-0000-0000-0000-000000000001';
select 'el documento del colaborador ya no habilita aptitud ni receta (debe 1): '||(
  public.cargar_documento_colaborador(:'consulta') -> 'aptitud'='null'::jsonb
  and public.cargar_documento_colaborador(:'consulta') #> '{consulta,tratamiento}'='[]'::jsonb
)::int;
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select public.revocar_colaborador(:'acceso');
set local request.jwt.claim.sub='29400000-0000-0000-0000-000000000001';
select 'la revocación impide abrir la copia firmada (debe 0): '||(public.cargar_documento_colaborador(:'consulta') is not null)::int;
rollback;

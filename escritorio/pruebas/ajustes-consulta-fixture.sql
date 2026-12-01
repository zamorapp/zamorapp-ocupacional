-- Datos ficticios para el buscador de diagnósticos y las recomendaciones en WebView2.
insert into public.cie10 (codigo, descripcion, busqueda)
values ('I87.2', 'Insuficiencia venosa (crónica) (periférica)', 'i87.2 i872 insuficiencia venosa (cronica) (periferica)')
on conflict (codigo) do nothing;

insert into public.lista_items (org_id, lista, codigo, nombre)
values ('10000000-0000-0000-0000-000000000001', 'diagnostico', 'I87.2', 'Insuficiencia venosa de prueba');

insert into public.trabajadores (id, org_id, empresa_id, cedula, nombres, apellidos)
values ('30000000-0000-0000-0000-00000000000f', '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a', '99009900', 'Paciente', 'Ficticio');

insert into clinico.consultas (id, org_id, empresa_id, trabajador_id, estado, fecha, medico_id)
values ('40000000-0000-0000-0000-00000000000f', '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-00000000000f',
  'borrador', public.hoy_caracas(), '00000000-0000-0000-0000-0000000000a1');

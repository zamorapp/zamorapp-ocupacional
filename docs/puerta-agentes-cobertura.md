# Puerta para agentes · cobertura y decisiones del titular

La versión publicada de referencia (PR 417) expone 30 herramientas. Esta rama añade `proponer_gestion` y `ver_gestion`. El servicio sigue en la web y requiere internet. La guía de operaciones por permiso aparece en Configuración › Puerta para agentes. La lista de herramientas anunciadas es común a las llaves. La base comprueba el permiso efectivo en cada llamada.

| Área | Función ya disponible | Propuesta nueva que puede revisar el titular |
|---|---|---|
| Pacientes, empresas, nómina y agenda | Buscar y crear empresa o trabajador, agendar, preparar reprogramación o cancelación individual | Datos personales, traslado entre empresas, convocatoria de jornada, revisión de nómina |
| Atención y enfermería | Récipes, órdenes y constancia desde consulta firmada | Antecedentes y consulta dictados, referencias, restricciones, seguimiento de enfermería |
| Resultados y prestadores | Catálogo, perfiles y enlaces a órdenes | Revisión de resultados, remisión, recepción parcial y directorio |
| Documentos y comunicaciones | Borradores clínicos y enlaces que abre el titular | Selección de paquete al paciente, hojas de bienestar, propuesta de correo individual con un destinatario y una referencia documental |
| Portal empresarial | Reportes permitidos por empresa | Revisión de solicitudes y preparación de avisos de RR. HH. |
| Seguridad laboral y prevención | Reporte agregado de accidentalidad y cifras de vigilancia | Accidente, investigación, riesgos, ergonomía, psicosocial e inspección |
| Epidemiología y contratos | Cifras agregadas, programas y borradores de informe general | Gestión de vigilancia para un contrato identificado de una empresa |
| Administración | Crear servicios, perfiles y presupuesto, preparar notas de cobro y proponer precios | Conciliación de prestaciones y facturación |
| Operación y soporte | Configuración de llaves y su registro en la sesión del administrador | Ajustes operativos, equipos, revisión de respaldo y de conflictos de sincronización |

## Recorrido

1. El agente utiliza la herramienta específica si existe. Para el resto elige una operación del catálogo cerrado, reúne los datos indicados por el titular y usa una referencia UUID individual. Ensaya antes de guardar.
2. La puerta valida organización, permiso de creación, casilla correspondiente, trabajador y empresa. En los traslados comprueba también la empresa de destino. Las propuestas de documentos requieren que el titular conserve su acceso clínico.
3. El ensayo devuelve un resumen. Guardar con la misma referencia y el mismo contenido conserva la propuesta. Reutilizarla con otro contenido produce un error. El agente consulta únicamente el estado de una referencia de su propia llave.
4. El titular abre **Configuración › Puerta para agentes › Revisar gestiones del agente**, o la tarjeta de pendientes de Inicio. Puede aprobar o descartar una propuesta. La lista conserva el contenido que aprobó, su fecha, autor, destino y estado.
5. Desde **Aprobadas** el titular abre el módulo, revisa los datos vigentes y realiza la actuación mediante el flujo normal. Después marca **Ya realicé la gestión**. El estado «Completada» registra esa confirmación humana. La aprobación de una gestión genérica no ejecuta automáticamente un traslado, un cargo, una firma o un envío. Las herramientas específicas de citas y constancias conservan su propio flujo de aprobación.

## Límites y comprobaciones

- El agente no recibe la historia individual, los diagnósticos ni el texto privado que quedó en la bandeja. Para una historia o consulta prepara únicamente lo dictado. La validación clínica, los hallazgos y la firma corresponden al profesional.
- Un correo por propuesta, con un destinatario y una referencia documental. El titular selecciona el documento vigente, comprueba que el destinatario esté autorizado y lo envía desde el módulo correspondiente.
- Las áreas administrativas de RR. HH. reciben contenido operativo. Los informes de vigilancia mantienen sus reglas de agrupación, y las propuestas por contrato no cambian los indicadores generales.
- La decisión exige sesión humana del titular, rol administrativo sin límite de empresa y conexión. Perder el acceso clínico bloquea la lectura y decisión de propuestas que lo requieren. La llave carece de acción de aprobación.
- Las credenciales, gestión de usuarios privilegiados, firma y sello, emisión definitiva, eliminación, restauración y sincronización forzada siguen en los controles del producto. Una propuesta de revisión de soporte no concede esos permisos.
- El catálogo incluye funciones existentes de ZamorApp. Los módulos futuros (por ejemplo cuentas por pagar o una integración aún sin desarrollar) requieren su propio diseño y validación antes de incorporarse.
- La limpieza usa el plazo configurado para borradores del agente, inicialmente 30 días desde la preparación. Lo registrado por el titular en el módulo de destino sigue las reglas de ese módulo.
- Las propuestas contienen texto y referencias para revisar. La bandeja abre los módulos correspondientes. Para operaciones cuya ejecución dependa de un formulario, el titular completa ese formulario. La automatización de la ejecución tras aprobar requiere una integración específica por operación.

## Verificación de esta rama

- En producción, la puerta respondió a resumen, lectura de preparados, vigilancia y cobros. Se ensayó un servicio ficticio sin guardarlo. Esto comprueba el acceso actual del conector y las casillas ensayadas.
- En PostgreSQL temporal se aplicaron las migraciones y pasaron 291 comprobaciones en nueve archivos SQL de la puerta, incluidas las 30 operaciones en modo ensayo, permisos, aislamiento, reintentos, decisiones del titular y retención.
- El recorrido web con una cuenta ficticia mostró la propuesta, permitió aprobarla, abrir su módulo y registrar su finalización. Se revisó la bandeja a 390 y 1366 píxeles, en claro y oscuro. Las dos pruebas dirigidas de la puerta de Escritorio verificaron inicio de sesión y lectura con red, además del rechazo de una decisión sin red. La prueba móvil fue en navegador con ancho simulado.
- El catálogo y sus rutas pasaron las 13 pruebas de la puerta web. TypeScript y la compilación de producción finalizaron correctamente.

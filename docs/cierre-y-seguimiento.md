# Cierre de consulta y seguimiento

## Próxima evaluación

En la consulta, en Atención o en la ficha, abrir **Próxima evaluación**. Usar la fecha de esa atención como base. Elegir el motivo vigente y una fecha exacta o días naturales desde la consulta. Verificar el día de la semana y guardar. Para corregir, abrir la misma acción. Tras una prevacacional se sugiere postvacacional. La alerta utiliza la campana del equipo clínico y deja la reserva de cita como acción independiente.

**Prevacacional.** En Solicitar cita se puede proponer el día de la postvacacional para todo el lote. El portal registra esa propuesta en la nota de cada cita. Seguridad por proyecto la incluye en el detalle de la solicitud para coordinación manual. No hay reserva automática. Si la cita del portal está vinculada a la consulta de la misma empresa, se sugiere la fecha al equipo médico. Se puede ajustar por días naturales o fecha, guardar u omitir. Las alertas existentes se modifican desde Próxima evaluación. Si el cierre se guarda pero la alerta falla, comprobarla antes de imprimir.

**Aptitud.** La etiqueta describe el objetivo de la evaluación elegida. El resultado y las restricciones los determina el profesional. No usar el resultado de egreso para decidir la terminación de la relación laboral.

Al imprimir la revisión actual, el informe completo y el del trabajador muestran el motivo validado contra el catálogo y la fecha. Las notas privadas se gestionan aparte. Una revisión archivada o una constancia laboral no toma datos del aviso actual.

## Firma en consulta

1. Antes de examinar, explicar la finalidad y el alcance, los beneficios, los riesgos y alternativas que correspondan. Atender las dudas y respetar la decisión libre de aceptar, rechazar o retirar el permiso. En Examen se puede registrar la autorización previa por separado.
2. En Conclusiones abrir Firma del trabajador. Revisar con la persona los documentos de la atención y la decisión sobre confirmar el consentimiento que ya dio. El texto breve no sustituye el diálogo ni autoriza procedimientos distintos. Comprobar la identidad del profesional y la fecha de la atención. Si no hubo autorización previa, dejar sin marcar esa confirmación.
3. Si corresponde, proponer resultados concretos y mostrar el destinatario y el texto al trabajador. En el teléfono podrá autorizar o rechazar el envío y firmar en ambos casos. Sin texto no se solicita esa decisión. El permiso no causa un envío ni concede acceso al portal.
4. Preparar el teléfono del médico o del trabajador. Revisar juntos las hojas, comparar las seis cifras y validar la respuesta de esa sesión. El nuevo trazo se aplica solo al conjunto seleccionado. Una corrección exige otra firma.
5. Verificar el archivo privado de la copia firmada. Para separar la constancia, usar el selector de impresión de la barra. El diálogo nativo puede imprimir todo el conjunto si no hay selección. Revisar la vista previa antes de compartir. La entrega automática no reproduce el ejemplar privado.

Abrir el PDF firmado de la revisión para reimprimirlo. La historia de esa atención cubre una consulta y deja fuera los episodios anteriores. Una firma de asistencia previa no sirve para firmar un informe distinto.

**Atenciones anteriores.** En Conclusiones, el profesional puede elegir «Ver informe con constancia original de asistencia adjunta» cuando existe una sola acta válida de la misma persona y consulta. Debe comparar la fecha y la identidad en el original antes de imprimir. La copia une las hojas sin transferir la firma al informe. No sirve para acreditar recepción, consentimiento ni comunicación de resultados. La copia queda fuera de los envíos automáticos.

**Referencias del diseño.** El [Código Internacional de Ética Médica de la AMM](https://www.wma.net/es/policies-post/codigo-internacional-de-etica-medica/) trata la decisión previa y la confidencialidad en los apartados 15 y 22–23. Los [principios de la OIT para la vigilancia de la salud laboral](https://www.ilo.org/es/media/305551/download) orientan la separación entre la atención y la divulgación. Para los objetivos según evaluación se consultaron los artículos 27–32 de la [NT-03-2016 venezolana, copia de consulta](https://medisalud.com.ve/wp-content/uploads/2020/09/NORMA_TECNICA_NT_03_2016_del_Servicio_de_Seguridad_y_Salud_Een_el_Trabajo_.pdf#page=17). El texto es una ayuda para el profesional y no acredita por sí mismo el cumplimiento normativo.

## Prevención por diagnóstico y evaluación

En Diagnóstico y en Conclusiones se proponen los mismos textos y fichas. La aplicación calcula las coincidencias en el dispositivo al cambiar la lista de diagnósticos o el motivo. El profesional incorpora las frases de cada destino, puede editarlas y elige por separado las fichas de bienestar. Los textos se guardan con la consulta. Las fichas se preparan para la vista previa en esa sesión. No se agregan a enlaces anteriores ni se envían solas.

Para K42 y K42.9 se propone revisar las exigencias de la tarea y las ayudas disponibles. El trabajador recibe las orientaciones que se seleccionen para su puesto y su casa. K42.0 y K42.1 priorizan atención inmediata. La [clasificación de hernia umbilical](https://gesund.bund.de/en/icd-code-suche/k42), la [guía de MedlinePlus](https://medlineplus.gov/spanish/ency/article/000960.htm) y las [señales de alarma del NHS](https://www.nhs.uk/conditions/hernia/) orientan este caso. El resto del catálogo enlaza sus fuentes desde cada grupo. Los ajustes al puesto se individualizan según la tarea y las indicaciones del profesional.

Los textos ambiguos o contradictorios se dejan para revisión. Una guía de seguimiento general no equivale a una recomendación específica. El panel no sustituye la valoración de gravedad ni determina una capacidad de carga, la aptitud o el origen laboral. Revisar las elecciones anteriores si cambia el contexto. Las frases de la organización y el texto libre también deben revisarse antes de imprimir. Reservar el diagnóstico, los cuidados de salud y las fichas para el trabajador. La constancia laboral recibe solo las medidas funcionales que correspondan.

## WhatsApp

Confirmar el celular y el destinatario en la propia consulta. Guardarlo en la ficha es opcional. Preparar el enlace una sola vez y abrir WhatsApp desde el botón del resultado. Comprobar el chat antes de pulsar Enviar. Distinguir enlace preparado, mensaje enviado, apertura, descarga y acuse. Antes de anular, comprobar la hora y el teléfono de ese grupo de documentos.

## Comprobación local

Usar solo datos sintéticos y una Z de prueba. Ejecutar las pruebas de scripts/pruebas sobre firma presencial, consentimiento, anexos, próxima evaluación y WhatsApp. En un servidor de prueba de bucle local con ZAMORAPP_PRUEBA_IMPRESION=1, sin credenciales, ejecutar cada script con el puerto local.

* scripts/verificar-firma-celular.mjs comprueba el gesto, el giro y el uso sin red.
* scripts/verificar-firma-conjunto.mjs verifica los documentos, la fecha, las dos decisiones, la ausencia de propuesta y la reconstrucción del PDF.
* scripts/verificar-envio-trabajador.mjs simula la preparación del enlace sin contactar con WhatsApp.
* scripts/verificar-asistencia-original.mjs comprueba el anexo original y el rechazo de archivos que no se pueden verificar.
* scripts/verificar-prevencion.mjs comprueba la selección con y sin conexión, los temas visuales, la impresión de cada ficha y la separación de contenido en la constancia y el informe.

El ensayo local no comprueba una entrega real, dos cámaras físicas o la instalación de Windows. Para cualquier publicación, verificar por separado la rama integrada, sus pruebas de permisos y la autorización del alcance.

## Reimpresión del original y seguimiento entre consultas

- En la ficha médica, abrir Consultas. Las fechas y los diagnósticos aparecen junto al tratamiento, reposo, procedimientos y dictamen. El estado médico de la consulta y el recibo del trabajador son hechos distintos. La pestaña de historia laboral conserva los empleos.
- Ver firmado abre el PDF de la versión y el conjunto que se aceptaron. Original anterior exige que la versión firmada siga en el historial. Si se agregan fotografías después del cierre, se ofrecen aparte al final de una copia, con su fecha y una leyenda del alcance. Corregir el texto implica una nueva firma para la nueva versión. Nunca extraer una rúbrica.
- En una revaloración nueva, revisar el origen. El control programado prevalece. Si falta otra selección, se propone la última consulta finalizada del mismo trabajador y empresa. Ante dudas se elige manualmente. Una propuesta se puede quitar, corregir, ampliar o acompañar de una nota por diagnóstico. Los borradores permiten seguir revisando. Se requiere confirmación para cerrar. En el teléfono sin red se consulta el tramo disponible y se verifica antes de guardar.
- Para emitir la Historia clínica laboral o el Informe médico general, elegir las fechas y consultar la vista previa. Revisar cantidad de consultas finalizadas, diagnósticos y anexos. Una ausencia de información no permite concluir que el paciente está sano. Usar la confirmación por fecha solo ante una evaluación revisada de un adulto. Esta confirmación se limita al ejemplar actual.
- Al aplicar su firma, el médico emite el documento de conjunto. Solicitar la recepción al trabajador solo tras revisar el texto, las fechas y los anexos incluidos. Comprobar que el PDF se guardó en la ficha y volver a abrirlo antes de salir. Las versiones acumuladas firmadas se consultan en Ejemplares firmados disponibles del período. Las empresas no acceden a estos documentos.

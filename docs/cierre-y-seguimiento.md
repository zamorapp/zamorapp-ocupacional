# Cierre de consulta y seguimiento

## Próxima evaluación

En la consulta, en Atención o en la ficha, abrir **Próxima evaluación**. Usar la fecha de esa atención como base. Elegir el motivo vigente y una fecha exacta o días naturales desde la consulta. Verificar el día de la semana y guardar. Para corregir, abrir la misma acción. Tras una prevacacional se sugiere postvacacional. La alerta utiliza la campana del equipo clínico y deja la reserva de cita como acción independiente.

Al imprimir la revisión actual, el informe completo y el del trabajador muestran el motivo validado contra el catálogo y la fecha. Las notas privadas se gestionan aparte. Una revisión archivada o una constancia laboral no toma datos del aviso actual.

## Firma en consulta

1. Recoger la autorización para el examen antes de realizarlo. El consentimiento y el registro de asistencia independientes se conservan con su alcance original.
2. Al cerrar la consulta abrir el informe para firma y elegir las hojas antes de revisar fotografías y explicaciones. Comprobar la fecha de la evaluación y la certificación. Si se confirma un consentimiento previo, documentar las cuatro explicaciones. Conservar íntegro cualquier original firmado.
3. Si corresponde, proponer resultados concretos y mostrar el destinatario y el texto al trabajador. En el teléfono podrá autorizar o rechazar el envío y firmar en ambos casos. Sin texto no se solicita esa decisión. El permiso no causa un envío ni concede acceso al portal.
4. Preparar el teléfono del médico o del trabajador. Revisar juntos las hojas, comparar las seis cifras y validar la respuesta de esa sesión. El nuevo trazo se aplica solo al conjunto seleccionado. Una corrección exige otra firma.
5. Verificar el archivo privado de la copia firmada. Para separar la constancia, usar el selector de impresión de la barra. El diálogo nativo puede imprimir todo el conjunto si no hay selección. Revisar la vista previa antes de compartir. La entrega automática no reproduce el ejemplar privado.

## WhatsApp

Confirmar el celular y el destinatario en la propia consulta. Guardarlo en la ficha es opcional. Preparar el enlace una sola vez y abrir WhatsApp desde el botón del resultado. Comprobar el chat antes de pulsar Enviar. Distinguir enlace preparado, mensaje enviado, apertura, descarga y acuse. Antes de anular, comprobar la hora y el teléfono de ese grupo de documentos.

## Comprobación local

Usar solo datos sintéticos y una Z de prueba. Ejecutar las pruebas de scripts/pruebas sobre firma presencial, consentimiento, anexos, próxima evaluación y WhatsApp. En un servidor de prueba de bucle local con ZAMORAPP_PRUEBA_IMPRESION=1, sin credenciales, ejecutar cada script con el puerto local.

* scripts/verificar-firma-celular.mjs comprueba el gesto, el giro y el uso sin red.
* scripts/verificar-firma-conjunto.mjs verifica los documentos, la fecha, las dos decisiones, la ausencia de propuesta y la reconstrucción del PDF.
* scripts/verificar-envio-trabajador.mjs simula la preparación del enlace sin contactar con WhatsApp.

El ensayo local no comprueba una entrega real, dos cámaras físicas o la instalación de Windows. Para cualquier publicación, verificar por separado la rama integrada, sus pruebas de permisos y la autorización del alcance.

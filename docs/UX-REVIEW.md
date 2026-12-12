# Registro y seguimiento de eventos

## Ronda 1 · Recorrido actual

| Momento | Entrada y acción de la persona | Resultado y siguiente paso |
| --- | --- | --- |
| Antes de registrar | Acceder al panel, confirmar autorización interna, preparar fechas, sede, descripción y semblanzas | Empezar el registro con al menos cinco días hábiles de anticipación. Los eventos con costo se gestionan primero con Educación Continua. |
| Registrar | Abrir «Registrar evento», capturar datos, completar programa y ponentes, revisar y enviar | El evento queda en revisión. La confirmación dirige a su ficha. Coordinación responde por correo en 3 a 5 días hábiles. |
| Atender observaciones | Abrir el evento desde el panel. Si requiere cambios, leer el motivo y editar la solicitud existente | Reenviar coloca la solicitud en revisión de nuevo. |
| Preparar | Tras la aprobación, abrir la ficha y consultar reserva, difusión y el registro de participantes | Compartir el QR del evento, reunir fotos y guardar una lista alternativa si corresponde. |
| Entregar el reporte | Desde la ficha, abrir el reporte, comprobar la asistencia, registrar organizadores y evidencias y revisar la entrega | El borrador permite continuar después. El envío queda disponible cuando termina el evento. Se reciben entregas tardías y se marca el retraso. |
| Consultar o corregir | Abrir el comprobante del reporte para consultar o imprimir. El propietario puede enviar correcciones | La actualización conserva el estado enviado. El control de versión evita sobrescribir una entrega más reciente. |
| Coordinar | Revisar solicitudes, registrar aprobación u observaciones, consultar asistencia y reportes | Los avisos existentes informan al organizador y, al aprobar, al equipo de códigos cuando corresponde. |

El panel responde «¿qué requiere mi atención?». La ficha responde «¿en qué estado está este evento y qué hago ahora?». El formulario responde «¿qué falta, qué se guardó y cómo lo envío?». Cada pantalla debe ofrecer una salida clara mientras carga, después de un error y al completar la acción.

## Referencias de servicios en producción

Se revisaron sitios públicos y documentación oficial de sus interfaces. Las áreas protegidas se evaluaron mediante la documentación disponible.

| Referencia | Patrón aplicado al trámite de FMP |
| --- | --- |
| [Eventbrite](https://support.eventbrite.com/hc/en-us/articles/34824758575634-How-to-schedule-a-publish-time-for-your-event) | Separar captura, revisión y envío. |
| [Luma](https://help.luma.com/p/check-in) | Hacer visible la tarea del día del evento dentro de su ficha. |
| [USCIS](https://www.uscis.gov/tools/checking-your-case-status-online) | Mostrar estado y siguiente acción juntos. |
| [GOV.UK Passport Office](https://www.gov.uk/government/publications/digital-customer-services-caseworker-guidance/digital-customer-services-how-a-customer-applies-online-accessible) | Confirmar el registro e indicar cómo consultar su seguimiento. |
| [OpenReview](https://docs.openreview.net/getting-started/frequently-asked-questions/how-do-i-complete-my-tasks) | Mantener una cola de trabajo para coordinación. |
| [Cornell Scheduling](https://scheduling.cornell.edu/getting-help/how-instructions-using-schedulingcornell/check-state-your-event-request-form) | Mostrar preparación pendiente y confirmada como estados distintos. |
| [Grants.gov Workspace](https://grants.gov/help/manage-workspaces/forms-tab) | Separar borrador guardado, revisión y entrega. |
| [Linear My Issues](https://linear.app/docs/my-issues) | Ordenar primero los eventos que requieren atención. |
| [Humanitix](https://help.humanitix.com/en/articles/8896951-how-to-check-in-your-attendees) | Junto al QR, explicar quién lo usa y qué alternativa tiene. |
| [EasyChair](https://easychair.org/docs/for_authors) | Corregir desde la solicitud original y volver a revisión. |

## Diez rondas

| Ronda | Entrega y resultado de revisión |
| --- | --- |
| 1. Recorrido inicial | Se trazó el flujo de registro y seguimiento con Impeccable y Emil. Diez agentes Luna revisaron el producto y diez estudiaron servicios en producción. |
| 2. Registro | Validación de fechas, foco al navegar entre etapas y accesos de edición desde la revisión. El criterio de anticipación se mantiene también al reenviar. Crítica independiente, 6 → 8/10. |
| 3. Panel | Reportes vencidos y próximos primero, acción junto al plazo, filtros móviles y anuncio del número de resultados. Crítica independiente, 6 → 8/10. |
| 4. Ficha y asistencia | El formulario general se identifica como no vinculado, se explica la alternativa imprimible y se distingue la lista entregada de las respuestas verificadas. La crítica detectó accesos faltantes en la checklist y un posible error de confirmación, ambos corregidos en integración. |
| 5. Reporte | Revisión con foco, confirmación explícita, comprobante adaptable y fecha de entrega. Crítica independiente, 9 → 9/10 en comportamiento. |
| 6. Coordinación | Cola y exportaciones completas. La crítica detectó el riesgo de paginación por desplazamiento bajo cambios concurrentes. Se cambió a cursor por ID y se impidió aplicar dos decisiones a la misma solicitud pendiente. |
| 7. Navegación | Controles móviles con nombre accesible, contraste de navegación y retorno al inicio de sesión al cambiar contraseña. La crítica motivó compactar los controles y mostrar el requisito de seis caracteres. |
| 8. Integración y funcionalidad | Pruebas del cursor, zona horaria de Tijuana, estados y plazos de reporte. Verificación en PostgreSQL desechable y navegador con datos de prueba. |
| 9. Puntuación | La revisión independiente estimó 7.6/10 frente a 6.8/10 inicial. Detectó tres ajustes finales en foco, fin del evento y preparación vencida. |
| 10. Cierre | Foco después de montar la etapa, mismo límite de fin en reporte y checklist, y preparación sin confirmar fuera de las tareas pendientes cuando el evento termina. La reevaluación independiente mantuvo 7.6/10. La última revisión en pantalla puso la lista de eventos antes de las métricas y actualizó el formulario abierto al llegar la hora de fin. |

Las puntuaciones son evaluaciones de las interfaces y del código por agentes. Las comprobaciones automatizadas utilizan datos de prueba y no miden tiempos de revisión, satisfacción de organizadores, entrega real de correo ni sincronización institucional de Google.

## Verificación final

- 54 pruebas Vitest y cuatro suites PostgreSQL locales. Las suites SQL cubren anticipación del registro, permisos y versiones de reportes, sincronización de asistencia y archivo histórico.
- Build de producción con TypeScript y ESLint, usando credenciales ficticias y una copia temporal de las fuentes. El detector de Impeccable no reportó hallazgos en los archivos modificados.
- Chromium con respuestas simuladas de Supabase. El panel y la ficha se revisaron a 320, 768 y 1280 px. A 320 px se completaron el registro y envío, la consulta del estado, el borrador, la entrega y la entrada a correcciones. También se comprobó que un reporte abierto habilita el envío al terminar el evento y que coordinación puede descargar el CSV completo desde una vista filtrada.

## Segunda revisión · diseño centrado en la tarea

| Ronda | Cambio |
| --- | --- |
| 1. Recorrido | Revisión Sol de la entrada, registro, corrección, preparación, asistencia y reporte. Se eligió una acción principal por estado. |
| 2. Navegación | La cabecera autenticada deja espacio para el contenido. La identidad institucional sigue visible y hay un acceso por teclado al contenido principal. |
| 3. Panel | Las correcciones y los reportes próximos o vencidos aparecen en una cola. El resto se consulta por nombre, sede, programa o estado. |
| 4. Registro | Pasos compactos y campos agrupados. La revisión permite regresar a editar antes de enviar. |
| 5. Ficha | Confirmación persistente al registrar, indicaciones de coordinación al corregir y una acción principal según el estado. |
| 6. Asistencia | Registro, QR y alternativa imprimible aparecen antes de los datos de referencia. Se distingue un formulario vinculado del formulario general. |
| 7. Reporte | Navegación por secciones, borrador recuperable y revisión explícita con la misma información que aparecerá en el comprobante. |
| 8. Coordinación | Cola de solicitudes con prioridad y presentación para teléfono, con filtros y revisión de cada solicitud. |
| 9. Acceso | Inicio de sesión, creación de cuenta y recuperación con la misma jerarquía y lenguaje. |
| 10. Integración | Revisión Sol independiente y pruebas de recorrido antes de publicar. |

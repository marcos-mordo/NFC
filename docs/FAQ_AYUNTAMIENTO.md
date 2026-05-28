# FAQ — preguntas frecuentes del Ayuntamiento

Anticipadas para reunión técnica con Concejalía + IT + Movilidad. Respuestas honestas, incluidas las incómodas.

## Sobre el producto

### 1. ¿Esto funciona o es vaporware?

Funciona end-to-end en entorno de staging. En la presentación se enseña:
- App instalándose en tu móvil personal.
- Registro de cuenta real.
- Recarga con tarjeta de prueba Stripe.
- Tarjeta virtual NFC operativa.
- Validador real (tablet) procesando boarding en directo.
- Panel admin viendo el viaje recién hecho.

El piloto despliega exactamente lo que se ve.

### 2. ¿Quién es el propietario del código?

Por defecto, nuestro. **Pero el contrato puede incluir cesión completa al Ayuntamiento** de todo el código + IaC + documentación + derecho de uso perpetuo. Es habitual en proyectos OSS de administración pública. Hablamos de licencia personalizada o tipo MIT/Apache 2.0 según preferencia del Ayto.

### 3. ¿Si vuestra empresa desaparece, qué hacemos?

Esta es la pregunta más importante de un funcionario IT serio. Respuesta:
- Tenéis el código completo, no es código compilado.
- Tenéis la documentación entera, incluido `OPERATIONS.md` runbook.
- Tenéis los Terraform — cualquier empresa de cloud puede desplegar la infraestructura idéntica en horas.
- Tenéis la BD en PostgreSQL estándar, no formato propietario.
- La app móvil ya está en Play Store / App Store con cuenta del Ayuntamiento, no nuestra.

Cualquier empresa de desarrollo de tamaño medio puede tomar el relevo en 2-4 semanas leyendo la documentación.

### 4. ¿Por qué no usar la app de un consorcio (CTAN p. ej.)?

Es opción legítima. Trade-offs:
- **Pro consorcio**: 0 desarrollo, integración con red interurbana.
- **Contra**: el Ayto. no tiene control, no tiene datos, no tiene branding propio, no puede modificar.
- **Pro nuestro**: branding El Puerto, datos del Ayto., flexibilidad.
- **Contra nuestro**: no integra con interurbano (Fase 5 si se desea).

Las dos son complementarias. Algunos municipios usan ambas.

### 5. ¿Funciona iPhone?

Sí, con limitación importante:
- En **Android** se usa NFC (HCE) — el móvil emula tarjeta, simplemente lo acercas al validador.
- En **iPhone** Apple NO permite HCE a terceros. La alternativa es **QR dinámico** que se muestra en la pantalla del móvil y el validador lo escanea con cámara. Funciona, pero la experiencia es un par de segundos más lenta.
- Esto NO es decisión nuestra ni resoluble. Apple lo hace así con todo el sector (Madrid, Barcelona, Londres tienen el mismo problema).

### 6. ¿Y la gente mayor que no tiene smartphone?

La tarjeta física **sigue siendo el método principal de uso para no-usuarios de app**. Se entregan en oficina del operador igual que ahora. La única diferencia: el saldo se gestiona en backend, no en el chip. El usuario no nota nada, pero el Ayto. tiene la trazabilidad.

### 7. ¿Compite con la tarjeta tradicional del concesionario?

**Coexisten** durante el piloto. Quien quiera seguir usando la tarjeta tradicional, lo hace. Quien quiera usar el móvil o tarjeta nueva, lo hace. Sin disrupción.

A medio plazo, el Ayto. y el concesionario decidirán juntos si fusionar sistemas o mantenerlos paralelos.

## Sobre seguridad y privacidad

### 8. ¿Dónde están los datos de mis ciudadanos?

AWS Irlanda (Dublín). Región **eu-west-1** dentro del EEE, sin transferencia internacional para los datos del ciudadano.

Excepciones documentadas en DPIA: Sentry (error tracking) usa servidores en EE.UU. con SCC (cláusulas tipo); Stripe usa Irlanda+EE.UU. con SCC. Ninguno almacena datos personales del ciudadano — solo metadatos de errores y de pago.

### 9. ¿Y si Amazon corta el servicio?

Improbable — AWS no ha tenido caída regional sostenida > 24h en eu-west-1 en 10 años. Aun así:
- Backups diarios automáticos en S3 (también AWS pero distintos servicios).
- Snapshots manuales antes de cambios grandes.
- DR documentado: redeploy en `eu-west-2` (Londres) en 4 horas con Terraform.

Y si el Ayto. prefiere proveedor europeo no-AWS (OVH, Hetzner, Scaleway), el código corre igual; sólo cambian los manifests Terraform.

### 10. ¿Está auditado en seguridad?

Autoauditado al 88% del estándar OWASP ASVS L2 (ver [`OWASP_ASVS_L2.md`](OWASP_ASVS_L2.md)). La auditoría externa certificada está presupuestada en Fase 4 (8 000 €/año), realizada por consultora externa con metodología pública.

### 11. ¿Cumple ENS Medio?

Cobertura sustancial. Los gaps son organizativos (política Ayto., responsable seguridad designado) más que técnicos. Detalle en [`PLIEGO_CUMPLIMIENTO.md`](PLIEGO_CUMPLIMIENTO.md) §3.

### 12. ¿Qué pasa si hay una brecha de datos?

Procedimiento documentado:
1. Detección automática (Sentry / CloudWatch) → alerta inmediata.
2. Evaluación interna < 1 hora.
3. Notificación al DPO Ayto. < 4 horas.
4. Si hay riesgo para los derechos: notificación a AEPD < 72 horas.
5. Comunicación a interesados si riesgo alto.
6. Postmortem público en transparencia.

## Sobre operación

### 13. ¿Cómo se factura el uso de Stripe / AWS?

**Modelo pass-through**: Stripe y AWS facturan directamente al Ayuntamiento (cuenta del Ayto.), sin margen del proveedor. El proveedor cobra solo por su trabajo (software, soporte, mantenimiento).

Esto evita el típico abuso del "cloud markup" donde el proveedor cobra 2x lo que cuesta realmente.

### 14. ¿Qué pasa si un validador se rompe?

- Repuesto en oficina técnica (incluido en hardware piloto).
- Tiempo de sustitución: < 4 horas en horario laboral.
- El bus puede seguir operando con cobro tradicional mientras tanto.

### 15. ¿Y si se pierde una tarjeta?

- Usuario llama / entra en la app → "Bloquear tarjeta".
- Tarjeta queda inutilizable en < 1 minuto en todos los validadores.
- El saldo se transfiere a una tarjeta nueva al solicitarlo.

### 16. ¿Cómo entreno a los conductores?

Formación incluida en el piloto (2 sesiones de 1h cada una):
- Funcionamiento normal del validador.
- Resolución de problemas básicos (reiniciar, modo offline visible).
- Cuándo escalar a soporte técnico.

Además, los conductores reciben un manual gráfico de 4 páginas que se queda en la cabina.

### 17. ¿Y cuando el bus está fuera de cobertura (Valdelagrana)?

El validador entra automáticamente en **modo offline**. Sigue cobrando, almacena los viajes localmente, y al recuperar señal los sincroniza. Hasta 30 minutos sin red sin problemas.

El usuario ve "OK (sin red)" en ámbar — sabe que está cobrado, pero el saldo no se ha actualizado todavía.

### 18. ¿Quién atiende al usuario que tiene un problema?

- **Soporte L0**: OAC del Ayuntamiento (resuelve dudas básicas).
- **Soporte L1/L2**: equipo del proveedor (problemas técnicos), 4h/día durante piloto.
- **Soporte L3**: arquitecto técnico (problemas graves), guardia.

Tiempo de respuesta acordado por nivel en SLA del contrato.

## Sobre presupuesto

### 19. ¿Por qué cuesta más caro que una app simple?

Una app simple sin backend serio, sin validadores, sin panel admin, sin cumplimiento RGPD, cuesta 15-25 k€. Nosotros entregamos el **sistema completo**: app + 2 validadores físicos + panel admin + backend cloud + cumplimiento + soporte 3 meses por 23 k€. La diferencia es proporcional al alcance.

### 20. ¿Cuánto cuesta a 5 años?

Inversión inicial (Fases 0+1+3): **117 550 €**
Operación anual (años 2-5): **51 000 €/año × 4 = 204 000 €**
**Total 5 años**: ~322 000 €

Coste por viaje (asumiendo 500 000 viajes/año a los 3 años): **~0,11 €/viaje**.
Comparable o inferior al coste actual de procesar viajes con efectivo + auditoría manual.

### 21. ¿Hay subvenciones disponibles?

Sí. Las más relevantes a fecha actual:
- **Fondos Next Generation EU** (componente digitalización, MaaS).
- **MITMA — Ayudas a transporte sostenible**.
- **FEDER — Smart Cities**.
- **Convocatorias autonómicas Junta de Andalucía** (digitalización pública).

El proveedor puede ayudar al Ayto. a redactar las propuestas pero la solicitud debe firmarla el Ayto.

### 22. ¿Hay penalizaciones si el proveedor incumple?

Sí, acordables en el contrato. Borrador de cláusulas:
- 5% del importe del hito si retraso > 2 semanas.
- 10% si retraso > 4 semanas.
- Resolución del contrato + devolución parcial si retraso > 8 semanas.
- KPIs de SLA: caída por debajo de objetivo → descuento proporcional en la factura siguiente.

## Sobre el equipo

### 23. ¿Cuántas personas trabajan en esto?

Equipo core: arquitecto técnico + 1-2 desarrolladores backend + 1 mobile + 1 DevOps. Total 3-5 personas con dedicación variable según fase. Más soporte L1 horario laboral.

Comparado con un Indra que asigna 20-30 personas, somos mucho más pequeños — pero también desarrollamos un sistema más sencillo y un alcance más acotado.

### 24. ¿Quién es el responsable técnico final?

[tu nombre + datos contacto]. Disponible para reuniones técnicas con el Ayto. cuando se solicite durante toda la vida del contrato.

### 25. ¿Trabajáis en otros municipios?

Ahora mismo este es nuestro primer despliegue real. Por eso el modelo es de piloto con coste cerrado y posibilidad de cancelar sin compromiso. **No queremos vender humo** — preferimos un piloto pequeño que convence, antes que un contrato grande que falla.

## Sobre el futuro

### 26. ¿Y si en 3 años el Ayuntamiento quiere algo distinto?

El código es vuestro (si se acuerda), el stack es estándar, la documentación completa. Cualquier proveedor cualificado puede continuarlo, o vosotros mismos si tenéis equipo TIC capaz.

Si nuestra empresa sigue, mantenemos el proyecto. Si decidís cambiar, no hay friction técnico para hacerlo.

### 27. ¿Se puede ampliar a otros municipios cercanos (Rota, Puerto Real, Chiclana)?

Técnicamente sí — el sistema es multi-tenant capable con ajustes menores. Comercialmente sería conversación nueva, no extensión automática. Si la Mancomunidad de la Bahía firma un acuerdo, mejor escenario para todos.

### 28. ¿Qué pasa si el Ayuntamiento cambia de gobierno?

El sistema sigue funcionando. Los datos y código son del Ayuntamiento, no del partido. El nuevo gobierno hereda algo operativo y puede decidir continuar, cambiar de proveedor o cerrar.

Nuestra recomendación: meter el sistema en operación normal del Ayto. antes de cualquier elección, para que sea política del Ayuntamiento, no de un equipo de gobierno.

---

**¿Tu pregunta no está aquí?** Mándala al email de la propuesta y la añadimos a este documento. La idea es que en la siguiente reunión todas las dudas posibles ya estén respondidas por escrito.

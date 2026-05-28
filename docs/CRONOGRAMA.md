# Cronograma de implantación

Plan realista por semanas desde la firma del convenio. Asume dedicación normal del equipo del Ayuntamiento; cualquier delay del Ayto. (firmas, acceso a buses) corre el cronograma sin penalización.

## Vista general (Gantt simplificado)

```
Mes:    1   2   3   4   5   6   7   8   9   10  11  12
Fase 0: ██──
Fase 1: ──████████████──
Fase 2:               ████
Fase 3:                  ████████████████
Fase 4:                                  ▷▷▷▷▷ (continuo)
```

## Fase 0 — Convenio + acceso técnico (semanas 1-4)

| Semana | Hito | Responsable |
|---|---|---|
| 1 | Firma del convenio de piloto | Alcaldía + proveedor |
| 1 | Reunión kickoff (proveedor + Ayto. + operador) | Todos |
| 1-2 | Designación de DPO Ayto. + sesiones DPIA | Ayto. + proveedor |
| 2 | Alta de dominio (`nfc-elpuerto.es` u otro) en Route53 | Proveedor |
| 2-3 | Creación AWS account corporativa del Ayuntamiento + role para proveedor | Ayto. (TIC) |
| 3 | Apple Developer Program a nombre del Ayuntamiento (si no existe) | Ayto. |
| 3 | Google Play Console a nombre del Ayuntamiento (si no existe) | Ayto. |
| 4 | Configuración Stripe (cuenta del Ayto. o concesionario) | Ayto. + concesionario |
| 4 | Firma DPIA por DPO | Ayto. |
| 4 | **HITO 0**: todo el acceso técnico listo, listos para desplegar | ✅ |

**Bloqueante crítico**: si el Ayto. no consigue Apple Developer en 3-4 semanas (Apple suele tardar), el iPhone queda fuera del piloto inicial. No bloquea Android.

## Fase 1 — Piloto operativo (semanas 5-16)

### Semanas 5-6: Despliegue inicial

| Semana | Hito |
|---|---|
| 5 | Despliegue de infraestructura staging con Terraform |
| 5 | Despliegue backend staging (CI/CD funcionando) |
| 5 | Build admin contra staging |
| 6 | Despliegue producción (mismo flujo) |
| 6 | Smoke test + load test k6 contra staging |
| 6 | **HITO 1**: stack en marcha, equipo del Ayto. accede al panel admin |

### Semanas 7-8: Onboarding piloto

| Semana | Hito |
|---|---|
| 7 | Configuración del operador en panel admin |
| 7 | Alta de la línea piloto + sus rutas + sus paradas |
| 7 | Alta de los 2 validadores (genera tokens de servicio) |
| 7 | Instalación física de validadores en los 2 buses |
| 8 | Onboarding técnico de los validadores (escaneo de QR de provisioning) |
| 8 | Pruebas reales en el bus parado (4 horas) |
| 8 | Pruebas reales en el bus en ruta sin pasajeros (1 vuelta completa) |
| 8 | **HITO 2**: 2 validadores operativos en buses reales |

### Semanas 9-10: Beta cerrada

| Semana | Hito |
|---|---|
| 9 | Publicación TestFlight (iOS) + Play Internal Testing (Android) |
| 9 | Reclutamiento de 30-50 betatesters (empleados Ayto. + conductores) |
| 9-10 | Recogida de feedback diario + bug-fixing |
| 10 | **HITO 3**: betatesters validan flujo completo recarga + viaje |

### Semanas 11-12: Lanzamiento público piloto

| Semana | Hito |
|---|---|
| 11 | App publicada en Play Store + App Store en producción |
| 11 | Campaña de comunicación del Ayto. (notas prensa, cartelería en paradas) |
| 11 | Formación a conductores de los 2 buses |
| 12 | Día D: piloto público abierto |
| 12 | Monitoring intensivo primeras 72h (proveedor on-call 24/7) |

### Semanas 13-16: Operación piloto + observación

| Semana | Actividades |
|---|---|
| 13-14 | Atención a tickets soporte; iteración semanal sobre feedback |
| 15 | Recogida de métricas para evaluación |
| 15 | Encuesta NPS a usuarios registrados |
| 16 | **HITO 4**: cierre del piloto, datos consolidados, informe a comisión |

## Fase 2 — Evaluación (semanas 17-20)

| Semana | Hito |
|---|---|
| 17 | Análisis de KPIs vs objetivos |
| 17 | Sesión técnica retrospectiva (proveedor + Ayto. + operador) |
| 18 | Encuesta a conductores |
| 18 | Reporte ejecutivo a Comisión de Movilidad |
| 19 | Decisión política: continuar a extensión o cerrar |
| 20 | Si continúa: firma orden de extensión |

## Fase 3 — Extensión a flota completa (semanas 21-40)

Asumiendo flota de ~15 autobuses urbanos:

| Bloque | Semanas | Hitos |
|---|---|---|
| Preparación | 21-24 | Compra hardware, integraciones específicas (pasarela concesionario, MIFARE, etc.) |
| Despliegue por lotes | 25-32 | 5 buses por sprint quincenal |
| Estabilización | 33-36 | Soporte intensivo, ajustes operativos |
| Go-live total | 37-40 | 100% flota operativa, transición efectivo→digital |
| **HITO 5** | 40 | Toda la flota en producción |

## Fase 4 — Operación continua (semana 41 en adelante)

| Cadencia | Actividad |
|---|---|
| Semanal | Revisión de tickets, deploy de bugfixes acumulados |
| Quincenal | Reunión operativa Ayto. + proveedor (30 min) |
| Mensual | Reporte de métricas + facturación |
| Trimestral | Reunión estratégica + planning de mejoras del backlog |
| Anual | Auditoría OWASP ASVS L2 + revisión DPIA |

## Riesgos del cronograma

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Apple Developer tarda > 1 mes | Media | Medio | iPhone se retrasa al hito 3 sin bloquear Android |
| Concesionario no firma para piloto | Alta | Bajo | Piloto usa Stripe directo; concesionario va a Fase 3 |
| Bus piloto no disponible | Media | Alto | Tener bus de reserva acordado |
| Bug crítico en hito 4 | Baja | Alto | Rollback ECS automático + backup conductor con efectivo |
| Festivo / Semana Santa | Alta | Bajo | Calendario respeta Semana Santa y agosto |
| Conductor reticente a usar el sistema | Media | Medio | Formación + presencia técnica en bus primer día |

## Disponibilidad del equipo proveedor

- **Lunes a viernes 09:00 - 19:00**: soporte normal.
- **Sábados 09:00 - 14:00**: guardia ligera durante piloto.
- **Domingos**: emergencias P1 (sistema caído) por escalado.
- **Agosto y Semana Santa**: cobertura mínima acordada de antemano.

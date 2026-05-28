# Plan de piloto — 1 línea, 2 buses, 3 meses

Especificación concreta y firmable del piloto operativo propuesto.

## Alcance del piloto

### Qué SÍ entra

- **1 línea urbana** de El Puerto. Recomendación técnica: **Línea L1 (Centro ↔ Valdelagrana)** — atraviesa zonas con cobertura variable, ideal para probar modo offline.
- **2 autobuses** asignados a esa línea, equipados con validador NFC.
- **App móvil** publicada en Play Store y App Store con marca del Ayuntamiento.
- **Recarga digital** con tarjeta bancaria + Apple Pay + Google Pay (Stripe en modo producción).
- **Hasta 500 tarjetas físicas NFC** distribuidas a usuarios voluntarios del piloto (sin claves del operador — saldo en backend).
- **Panel admin** accesible al equipo de movilidad del Ayuntamiento.
- **Soporte L1/L2** del proveedor durante toda la duración.

### Qué NO entra en el piloto

- Resto de la flota / líneas.
- Integración con la pasarela del concesionario (sigue su tarjeta tradicional en paralelo).
- Integración con claves MIFARE DESFire del operador actual.
- Wallet passes Apple/Google.
- Bono escolar / bono social.
- Mapa GTFS-RT abierto.

Todo esto queda para Fase 3 (extensión) si el piloto convence.

### Coexistencia con sistema actual

El sistema actual (efectivo + tarjeta tradicional) **sigue funcionando en paralelo**. El usuario puede:
- Subir al bus con la tarjeta tradicional → conductor cobra como siempre.
- Subir al bus con NFC virtual / tarjeta física piloto → valida en el terminal.

Sin obligación, sin disrupción. La conversión la decide el usuario.

## Quién participa

| Rol | Responsable | Dedicación |
|---|---|---|
| Sponsor político | Concejal Movilidad | Decisiones puntuales |
| Project owner Ayto. | Técnico Movilidad | 4h/semana |
| Operador transporte | Director operaciones | 2h/semana |
| DPO Ayto. | DPO designado | DPIA + revisiones |
| IT Ayto. | Responsable TIC | Setup AWS + onboarding |
| Conductores | 4 conductores rotando 2 buses | Formación 2h + uso diario |
| Soporte usuario L0 | OAC Ayto. | Atención telefónica básica |
| Proveedor — equipo técnico | [tu empresa] | Full-time durante semanas 5-12, soporte 4h/día semanas 13-16 |

## Hardware desplegado

- 2 tablets Android NFC industrial (Sunmi V2 Pro o equivalente certificado IP54).
- 2 soportes de fijación robustos para parrilla del autobús.
- 1 tablet + soporte de repuesto en oficina técnica.
- 500 tarjetas NFC Mifare Classic 1K con grabado serigráfico del Ayto.

Coste total hardware piloto: ~4 000 € (ver [`PRESUPUESTO.md`](PRESUPUESTO.md)).

## Cronograma del piloto

(Resumen — detalle día-a-día en [`CRONOGRAMA.md`](CRONOGRAMA.md))

```
Mes 1: Despliegue + onboarding + beta cerrada (50 usuarios)
Mes 2: Lanzamiento público + iteración semanal
Mes 3: Operación estable + recogida de KPIs + cierre
```

## Indicadores de éxito (KPIs)

Acordados con el Ayuntamiento al firmar el convenio. Mediciones automatizadas vía panel admin + Sentry + CloudWatch.

### KPIs primarios (deben cumplirse todos)

| KPI | Objetivo | Cómo se mide |
|---|---|---|
| Usuarios registrados en la app | ≥ 500 | Cuenta de `users.status = ACTIVE` |
| Validaciones diarias promedio | ≥ 200 | `count(trips where boardedAt = día)` |
| Tasa de validación exitosa | ≥ 98% | `success / (success + denegado_por_técnica)` |
| Latencia mediana de validación | < 1.5s | p50 de `trips.processed_at - boarded_at` |
| Disponibilidad sistema | ≥ 99% | CloudWatch ALB + RDS uptime |
| Bugs P1 (sistema caído) sin resolver en 4h | 0 | Conteo en panel soporte |

### KPIs secundarios (preferibles)

| KPI | Objetivo | Cómo se mide |
|---|---|---|
| Satisfacción usuarios (NPS) | > +30 | Encuesta in-app + presencial |
| Reducción tiempo de subida al bus | -50% | Cronometrado en sample real |
| Conversión registros → primer viaje | ≥ 50% | `users con trip / users registrados` |
| Recargas vía app (% sobre digital total) | ≥ 80% | `recharges from mobile_app / total digital` |
| Incidencias reportadas por usuario | < 5% de los usuarios | `count(distinct incidents.userId) / usuarios` |

### Métricas operativas (informativas)

- Top 5 paradas con más subidas → para planificación.
- Distribución horaria de validaciones → para frecuencias.
- % de boardings en modo offline → para evaluar cobertura del bus.
- Recaudación digital agregada → cuadre con facturación tradicional.

## Plan de comunicación

### Pre-lanzamiento (semana 11)

- Nota de prensa del Ayto. en medios locales.
- Cartelería en las paradas de la L1 + en los buses (vinilo trasero + display).
- Post en redes sociales del Ayto.
- Email a clubes/asociaciones de la zona Valdelagrana (público objetivo claro).

### Durante el piloto

- Bot informativo en WhatsApp / Telegram del operador.
- FAQs en web del Ayto.
- Sticker QR en parada para descargar la app directamente.

### Tras el piloto

- Datos públicos del piloto en sesión municipal (transparencia).
- Caso de éxito documentado para futuras licitaciones.

## Salida del piloto

Al cierre de la semana 16, se entrega al Ayuntamiento:

1. **Informe ejecutivo** (PDF, 10 páginas) con KPIs cumplidos, gráficas, conclusiones.
2. **Informe técnico** (PDF, 30 páginas) con incidencias, lecciones aprendidas, mejoras propuestas.
3. **Encuesta NPS** anonimizada de usuarios.
4. **Datos brutos** en CSV para análisis independiente.
5. **Acceso al panel admin** durante 30 días tras cierre del piloto para que el Ayto. consulte la data.

### Tres escenarios de salida

1. **Éxito completo** → Ayto. firma orden de extensión (Fase 3).
2. **Éxito parcial** → renegociación de alcance/precio antes de Fase 3.
3. **No convence** → cierre limpio. El Ayto. mantiene la propiedad del código. Sin compromiso de continuidad. Sin penalización.

## Criterios de aborto del piloto antes de tiempo

Casos extremos en los que se detiene el piloto y se factura proporcionalmente:

- Brecha de seguridad significativa con datos personales expuestos.
- Sistema caído > 24h consecutivas en 3 ocasiones.
- Incidencia operativa grave en el bus (más allá del software).
- Decisión política / cambio de gobierno que cambie el alcance.

En cualquiera de estos casos: reunión de cierre obligatoria con análisis de causas y compromiso público del proveedor de las acciones correctivas.

## Anexos

- [`PRESUPUESTO.md`](PRESUPUESTO.md) — desglose económico del piloto.
- [`CRONOGRAMA.md`](CRONOGRAMA.md) — calendario semanal detallado.
- [`PLIEGO_CUMPLIMIENTO.md`](PLIEGO_CUMPLIMIENTO.md) — cumplimiento normativo.
- [`OPERATIONS.md`](OPERATIONS.md) — runbook operativo.
- [`RGPD_DPIA.md`](RGPD_DPIA.md) — DPIA preparada para DPO.

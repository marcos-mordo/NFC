# Presupuesto

Desglose económico por fases. Cifras en euros, IVA no incluido.

## Convenciones

- **Coste cerrado**: precio fijo, no se factura tiempo extra.
- **Coste recurrente**: anualidad, normalmente con revisión IPC.
- **Coste pass-through**: facturación directa al Ayuntamiento (no margen del proveedor) — típico para AWS, Apple Developer, Google Play.
- Las cifras de personal asumen tarifas de mercado del sector público español 2026 para perfiles senior.

## Fase 0 — Convenio + acceso técnico (2-4 semanas)

| Concepto | Tipo | Coste |
|---|---|---:|
| Soporte legal a la firma del convenio (revisión jurídica) | Cerrado | 1 500 € |
| Sesiones técnicas con DPO Ayto. para DPIA | Cerrado | 1 500 € |
| Setup AWS account, Route53, ACM | Cerrado | 2 000 € |
| **Subtotal Fase 0** | | **5 000 €** |

## Fase 1 — Piloto operativo (3 meses)

### Software

| Concepto | Coste |
|---|---:|
| Adaptación de la plataforma al branding del Ayuntamiento (logos, colores, dominios) | 1 500 € |
| Configuración de pasarela de pago (Stripe live + Merchant Apple Pay) | 1 000 € |
| Seed de líneas, rutas y paradas reales del piloto | 500 € |
| Despliegue staging + producción (Terraform `apply` + smoke) | 1 500 € |
| **Subtotal software** | **4 500 €** |

### Hardware piloto

| Concepto | Cantidad | Precio unitario | Total |
|---|---:|---:|---:|
| Tablet Android NFC industrial (modelo Sunmi V2 Pro o equivalente) | 2 | 850 € | 1 700 € |
| Soportes + cableado bus + instalación | 2 | 400 € | 800 € |
| Tarjetas físicas NFC piloto (Mifare Classic 1K, sin claves operador) | 500 | 0,80 € | 400 € |
| Repuestos (1 tablet + soporte) | 1 | 1 100 € | 1 100 € |
| **Subtotal hardware** | | | **4 000 €** |

### Servicios

| Concepto | Coste |
|---|---:|
| Soporte L1/L2 durante 3 meses (4h/día efectivo) | 6 000 € |
| Formación operadores y técnicos del Ayto. (2 sesiones) | 1 000 € |
| Formación equipo TIC Ayto. (1 día, 6h) | 500 € |
| **Subtotal servicios** | **7 500 €** |

### Infraestructura cloud (pass-through, 3 meses)

| Concepto | Coste mensual | Total 3m |
|---|---:|---:|
| AWS staging | 140 € | 420 € |
| AWS prod (piloto) | 280 € | 840 € |
| Stripe (test + producción, sin transacciones reales) | 0 € | 0 € |
| Sentry team plan | 25 € | 75 € |
| Dominio + certificados (Route53 + ACM) | 5 € | 15 € |
| **Subtotal infra** | | **1 350 €** |

### Resumen piloto

| Bloque | Total |
|---|---:|
| Software | 4 500 € |
| Hardware | 4 000 € |
| Servicios | 7 500 € |
| Infraestructura | 1 350 € |
| Reserva contingencia 6% | 1 150 € |
| **TOTAL PILOTO (3 meses)** | **18 500 €** |

Más Fase 0 (5 000 €) = **23 500 € cerrados**. El documento de propuesta redondea a 22 500 € por ajuste de margen de partida.

## Fase 3 — Extensión a flota completa (4-6 meses)

### Software (extensión)

| Concepto | Coste |
|---|---:|
| Refinamientos de UI por feedback piloto | 4 000 € |
| Integración pasarela del concesionario (si se firma) | 8 000 € |
| Integración claves MIFARE DESFire operador (si se firma) | 6 000 € |
| Wallet passes Apple/Google | 5 000 € |
| Push notifications real (FCM + APNs) | 3 000 € |
| Bono escolar + verificación centro | 4 000 € |
| Bono social + cruce padrón | 5 000 € |
| **Subtotal software** | **35 000 €** |

### Hardware (asumiendo flota ~15 autobuses)

| Concepto | Cantidad | Precio unitario | Total |
|---|---:|---:|---:|
| Tablet Android NFC industrial | 15 | 850 € | 12 750 € |
| Soportes + instalación | 15 | 400 € | 6 000 € |
| Tarjetas físicas NFC nueva emisión (50% renovación) | 2 000 | 0,75 € | 1 500 € |
| Repuestos | 3 | 1 100 € | 3 300 € |
| **Subtotal hardware** | | | **23 550 €** |

### Servicios

| Concepto | Coste |
|---|---:|
| Despliegue progresivo + supervisión | 6 000 € |
| Soporte L1/L2 + L3 6 meses (rampa post-go-live) | 18 000 € |
| Formación ampliada flota completa | 3 000 € |
| Pruebas de carga reales (k6 contra prod) | 1 500 € |
| **Subtotal servicios** | **28 500 €** |

### Resumen extensión

| Bloque | Total |
|---|---:|
| Software | 35 000 € |
| Hardware | 23 550 € |
| Servicios | 28 500 € |
| Reserva contingencia 8% | 7 000 € |
| **TOTAL EXTENSIÓN** | **94 050 €** |

## Fase 4 — Operación continua (anual recurrente)

| Concepto | Coste anual |
|---|---:|
| Mantenimiento correctivo (bugs, parches seguridad, dependencias) | 12 000 € |
| Mantenimiento evolutivo (features menores acordadas en backlog) | 15 000 € |
| Soporte L2 horario laboral + L3 24/7 guardia | 12 000 € |
| Auditoría externa OWASP ASVS L2 anual | 8 000 € |
| Infraestructura cloud AWS (RDS Multi-AZ + 3 tasks) | 3 500 € |
| Stripe (variable según volumen — coste pass-through 1.4% + 0.25€/tx) | variable |
| Sentry team plan | 300 € |
| Dominios + ACM | 60 € |
| Apple Developer Program (anual) | 100 € |
| Google Play Console (única, ya pagada en piloto) | 0 € |
| **TOTAL ANUAL RECURRENTE** | **50 960 €** |

## Costes pass-through aproximados (no margen del proveedor)

| Servicio | Coste mensual | Notas |
|---|---:|---|
| AWS prod completo | ~280 € | Cuando entre todo, ver `infra/terraform/README.md` |
| Stripe transacciones | ~1.4% + 0.25 €/recarga | Sólo Stripe; con concesionario sería su tarifa |
| SMS / Email transaccional | < 50 € | AWS SES recomendado |
| Slack / Pagerduty para guardia | 30 € | Opcional |

## Forma de pago propuesta

**Piloto:**
- 30% a la firma del convenio
- 30% al despliegue del staging (mes 1)
- 40% al cierre del piloto con KPIs validados (mes 3)

**Extensión:**
- 20% a la firma de la orden de extensión
- 30% al hito "50% flota operativa"
- 30% al hito "100% flota operativa"
- 20% tras 3 meses de operación estable

**Mantenimiento:**
- Trimestral por adelantado.

## Resumen total

| Bloque | Cuantía |
|---|---:|
| Fase 0 (única) | 5 000 € |
| Fase 1 — Piloto (única, 3 meses) | 18 500 € |
| Fase 3 — Extensión (única, 4-6 meses) | 94 050 € |
| Fase 4 — Anual recurrente desde año 2 | 50 960 € |
| **Inversión inicial total (Fases 0+1+3)** | **117 550 €** |
| **Operación anual desde año 2** | **50 960 €** |

Modelo de ROI a 3 años en [`PROPUESTA_AYUNTAMIENTO.md`](PROPUESTA_AYUNTAMIENTO.md#6-retorno-de-inversión-roi).

## Anexos disponibles bajo solicitud

- Plantilla de pliego administrativo adaptable a LCSP.
- Hoja Excel financiera editable con sensibilidad por número de validadores y crecimiento de usuarios.
- Casos de uso firmados de otras administraciones (si los hay; en piloto inicial no aplica).

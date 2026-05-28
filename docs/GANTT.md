# Cronograma visual — De repo a contrato firmado

Plan secuencial desde "el código está hecho" hasta "tengo factura cobrada por el piloto".

```
                          MES 1         MES 2         MES 3         MES 4         MES 5         MES 6         MES 7         MES 8         MES 9
                       ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
A · Validación local   ██░░                                                                                                          ←  1 sem
B · Demo material         ██░                                                                                                        ←  3 días
C · Contacto Ayto           ████████████░                                                                                            ←  4-8 sem
D · Firma convenio                       ████████░                                                                                   ←  2-4 sem
E · Piloto operativo                              ████████████████████████░                                                          ←  3 meses
                                                  │  ↑ HITO 1: validadores instalados (sem 8)
                                                  │           ↑ HITO 2: lanzamiento público (sem 11)
                                                  │                            ↑ HITO 3: cierre + KPIs (sem 16)
F · Extensión flota                                                              ████████████████████████████░  ←  4-6 meses
                                                                                  │ ↑ HITO 4: 50% flota (sem 28)
                                                                                  │                  ↑ HITO 5: 100% flota (sem 40)
G · Operación continua                                                                                          ▷▷▷▷▷▷  ←  indefinido
```

## Detalle por fase

### Fase A — Validación local (semana 1)

| Día | Tarea | Quién | Output |
|---|---|---|---|
| L | `pnpm install` + arreglar versiones | Dev senior | sin errores |
| M | Backend + migrate + seed + admin arrancando | Dev senior | login admin funcional |
| X | Tests unit + e2e | Dev senior | verdes |
| J | Mobile arranca contra backend | Dev senior | login móvil funcional |
| V | Validator arranca + Terraform validate | Dev senior + DevOps | sin errores |

**Coste**: 2 500 € (1 semana dev senior).
**Riesgo**: bajo. Es solo "hacer que arranque".

### Fase B — Material comercial (semanas 1.5)

| Día | Entregable |
|---|---|
| 1 | Vídeo demo de 3 min (capturas + voiceover) |
| 2 | Pitch deck PDF de 12 láminas |
| 3 | Datasheet 1 página + setup repo privado con NDA |

**Coste**: 1 500 € (3 días + diseño).

### Fase C — Contacto Ayuntamiento (semanas 2-10)

```
Semana 2  → Email + carta certificada a Concejalía Movilidad
Semana 2  → Email a Alcaldía
Semana 3  → LinkedIn + email al Director TIC
Semana 4  → Reunión exploratoria con concesionario actual (si aceptan)
Semana 5  → Asistencia a pleno municipal (sin presentar, sólo conocer terreno)
Semana 6  → Reunión técnica 1.5h (demo en vivo + Q&A)
Semana 7  → Petición de inclusión en Comisión Informativa
Semana 8  → Presentación 20 min en Comisión
Semana 9  → Reunión negociación coste + alcance + KPIs
Semana 10 → Borrador convenio recibido
```

**Coste**: 500 € (desplazamientos + materiales).
**Riesgo**: ALTO. El Ayuntamiento puede no contestar, contestar tarde, o decir no. Plan B documentado abajo.

### Fase D — Firma convenio + acceso técnico (semanas 10-14)

| Semana | Hito |
|---|---|
| 10-11 | Revisión jurídica (abogado externo del Ayto) |
| 11 | DPO designado + sesiones DPIA |
| 12 | AWS account, Route53, ACM, dominio configurados |
| 12 | Apple Developer + Google Play Console activos |
| 13 | Stripe configurado en test |
| 13 | DPIA firmada |
| 14 | **CONVENIO FIRMADO** + primer pago recibido |

**Coste**: 5 000 €.

### Fase E — Piloto 3 meses (semanas 15-26)

```
Semana 15-16  Bloque despliegue inicial         (Terraform apply, staging+prod en marcha)
Semana 17-18  Bloque onboarding piloto          (2 validadores instalados en buses)
Semana 19-20  Bloque beta cerrada               (30-50 testers internos)
Semana 21-22  Bloque lanzamiento público        (App en stores, campaña)
Semana 23-26  Bloque operación + observación    (monitorización + iteración)
```

**Hitos cobrables** (40% al cierre):
- Semana 16 → HITO 1: stack operativo
- Semana 18 → HITO 2: validadores instalados
- Semana 22 → HITO 3: lanzamiento público
- Semana 26 → HITO 4: cierre con KPIs validados → último pago

**Coste**: 18 500 €.

### Fase F — Extensión flota (meses 7-11)

```
Mes 7  Bloque preparación        compra hardware (15 validadores)
Mes 7  Bloque integraciones      pasarela concesionario + MIFARE DESFire
Mes 8  Bloque despliegue lote 1  5 buses
Mes 9  Bloque despliegue lote 2  5 buses más
Mes 10 Bloque despliegue lote 3  últimos 5 buses
Mes 11 Bloque estabilización     transición efectivo → digital total
```

**Coste**: 94 050 €.

### Fase G — Operación continua (mes 12 →)

Mantenimiento + soporte + features menores acordadas en backlog.
**Coste anual recurrente**: 50 960 €.

## Vista económica acumulada

```
Inversión propia (Fases A+B antes de pagar)    →    4 000 €
Cobros del Ayto (Fase D firma)                 →    5 000 €    (balance +1 000 €)
Cobros piloto Fase E (4 hitos)                 →   18 500 €    (balance +19 500 €)
Cobros extensión Fase F (4 hitos)              →   94 050 €    (balance +113 550 €)
Cobros operación año 1                         →   50 960 €    (balance +164 510 €)
```

**Punto de equilibrio**: hito 1 del piloto (semana 16). A partir de ahí, balance positivo.

## Riesgos del cronograma + planes B

| Riesgo | Probabilidad | Plan B |
|---|---|---|
| Ayto. no contesta tras 8 semanas | ALTA | Pivotar a Rota, Chiclana, San Fernando (mismo material, mismo coste) |
| Concejalía cambia tras elecciones | MEDIA | Cerrar firma ANTES de elecciones; conseguir patrocinador TIC que sobrevive cambios |
| Concesionario bloquea piloto | MEDIA | Piloto usa Stripe directo durante Fase E. Integración concesionario es Fase F (mes 7+) |
| Bus piloto no disponible 3 meses seguidos | MEDIA | Pacto con reserva de 2 buses adicionales en convenio |
| Bug crítico en hito 4 piloto | BAJA | Convenio incluye 1 sprint de "buffer" + rollback automático ECS |
| Apple Developer tarda > 4 semanas en aprobar cuenta | ALTA (Apple es lenta) | iPhone se retrasa al hito 3 sin bloquear Android (que va en paralelo) |
| Stripe rechaza activación cuenta empresarial | BAJA | Stripe rara vez rechaza Ayuntamientos; backup PayPal o Redsys (con +2 semanas integración) |

## Hitos donde DETENER si fuera necesario

Acordar con el Ayuntamiento puntos de salida limpia:

- **Fin Fase A**: si nunca arranca local → cancelar todo, sin Ayto.
- **Fin Fase C semana 8**: si no hay reunión técnica → pivotar a otro municipio.
- **Fin Fase D**: si convenio se atasca > 8 semanas → cancelar sin penalización.
- **Fin Fase E semana 22**: si NPS < 0 o validaciones < 50% objetivo → cierre piloto sin extensión.

## Indicadores semanales para tu tracking interno

Mide cada lunes:
- # contactos enviados esta semana
- # respuestas recibidas
- # reuniones agendadas
- # hitos cumplidos del cronograma
- € facturado acumulado vs presupuesto
- Bloqueos abiertos > 7 días

Si dos semanas seguidas tienes 0 progreso comercial sin bloqueo claro, replantear estrategia.

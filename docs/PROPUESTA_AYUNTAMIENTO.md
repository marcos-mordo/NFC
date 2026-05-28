# Propuesta al Ayuntamiento de El Puerto de Santa María

## Plataforma oficial de transporte urbano con tarjeta virtual NFC

> Documento de presentación para Alcaldía, Concejalía de Movilidad y Comisión Informativa.

---

## 1. Resumen ejecutivo

Proponemos al Ayuntamiento la implantación de la **primera plataforma digital end-to-end de transporte urbano** del municipio: una app oficial para que los ciudadanos paguen con el móvil, una red de validadores NFC en los autobuses, y un panel de gestión para el operador y el área de movilidad.

**El producto está construido.** Esta no es una propuesta sobre papel: hay código operativo, infraestructura definida, plan de despliegue probado y documentación regulatoria preparada. Lo que pedimos al Ayuntamiento es **un piloto de 3 meses en 1 línea con 2 autobuses** para demostrar el valor real, con coste cerrado y sin compromiso de continuidad si no convence.

**El compromiso económico para el piloto: 22 500 €** (cerrado), incluyendo software, instalación, soporte y formación. Si el piloto cumple los criterios de éxito que acordemos en el contrato, propondríamos la implantación completa por **fases acordadas con el operador**.

## 2. El problema

El sistema actual de cobro en el transporte urbano de El Puerto:

- **Dinero en efectivo** en el bus → retrasos, riesgo para el conductor, contabilidad manual, sin trazabilidad.
- **Tarjeta de transporte tradicional** → punto único de venta para recarga, sin app, el usuario tiene que ir físicamente a un kiosko o estanco.
- **Sin información en tiempo real** para el Ayuntamiento sobre uso real de las líneas, recaudación, incidencias, satisfacción.
- **Sin tarjeta virtual en el móvil** → el ciudadano no puede simplemente "pasar el móvil" como en Madrid (EMT), Sevilla (Tussam) o Barcelona (T-Mobilitat).

El resultado: una experiencia de usuario obsoleta frente a otras ciudades, datos operativos pobres para tomar decisiones de planificación, e impedimento para captar usuarios jóvenes que esperan pagar todo desde el móvil.

## 3. La solución propuesta

Una plataforma integrada de 4 piezas que **ya funcionan en conjunto**:

### 3.1. App ciudadano (Android + iOS)

- Tarjeta virtual NFC en el móvil (HCE en Android, QR cifrado en iPhone — limitación técnica de Apple, no nuestra).
- Recarga con tarjeta bancaria, Apple Pay o Google Pay.
- Saldo y consumo en tiempo real.
- Histórico de viajes con líneas usadas.
- Compra de bonos (10 viajes, mensual).
- Mapa de líneas y paradas.
- Reporte de incidencias al área de movilidad.
- Cumplimiento RGPD completo (gestión consentimientos, derecho al borrado, portabilidad de datos).

### 3.2. Validadores NFC en autobuses

- Terminal Android empotrado en el bus.
- Lectura de tarjeta física + móvil NFC + QR.
- **Modo offline 30 minutos** — sigue funcionando cuando el bus pierde cobertura (típico en zonas como Valdelagrana).
- Sincronización automática al recuperar red.
- Antifraude integrado (detecta tarjetas clonadas, lecturas anómalas).
- Pantalla grande visible al usuario con saldo restante.

### 3.3. Panel administrativo web

- Gestión de usuarios, tarjetas, validadores.
- Visualización de viajes y recaudación en tiempo real.
- Recargas manuales en oficina municipal.
- Resolución de incidencias.
- Exportación CSV para contabilidad.
- Estadísticas operativas (top líneas, hora pico, ingresos).
- Gestión de roles (super admin, admin, operador, soporte, sólo lectura).
- **2FA obligatorio** para administradores con datos sensibles.

### 3.4. Backend en la nube

- API REST + tiempo real (WebSocket).
- Base de datos cifrada en AWS Frankfurt/Irlanda (territorio UE).
- Copias de seguridad diarias con retención 7 días.
- Trazabilidad completa de toda acción administrativa (`audit_logs`).
- Escalado automático: soporta 1000 validaciones por segundo (hora punta toda la flota).
- 99.5% SLA de disponibilidad mensual.

## 4. ¿Por qué nuestra propuesta?

### 4.1. **Producto ya construido — riesgo cero de "vaporware"**

A diferencia de la mayoría de propuestas en pliegos públicos, no estamos prometiendo construir algo. **Está construido.** En la presentación se puede ver funcionando: la app instalada, una recarga real, un validador procesando una tarjeta. El plazo del piloto es de instalación + adaptación, no de desarrollo.

### 4.2. **Arquitectura abierta — sin lock-in con nuestro equipo**

- Todo el código entregable es **propiedad del Ayuntamiento** según contrato.
- Stack tecnológico estándar (Node.js, PostgreSQL, Flutter, AWS) — cualquier equipo técnico cualificado puede mantenerlo en el futuro.
- Documentación técnica exhaustiva incluida (15 documentos técnicos + plan de operaciones).
- Plataforma "headless": las decisiones sobre pasarela de pago, marca, dominios, son del Ayuntamiento.

### 4.3. **Diseñado para integrarse con el concesionario actual**

El sistema está construido con **arquitectura hexagonal** que permite integrar la pasarela de pago del concesionario actual del transporte cuando se firme convenio, sin reescribir nada. Hoy funciona con Stripe (estándar internacional); mañana puede conectar a cualquier pasarela específica que exija el operador.

### 4.4. **Cumplimiento normativo prioritario, no añadido al final**

- **RGPD**: DPIA completa preparada para firma del DPO del Ayuntamiento.
- **ENS (Esquema Nacional de Seguridad)**: nivel medio cubierto. Documentado por categoría.
- **OWASP ASVS L2**: autoauditoría 88% cobertura, listos para auditoría externa.
- **Accesibilidad WCAG AA**: app y panel diseñados con tamaños, contraste y semántica conformes.
- **Ley 9/2017 (LCSP)**: documentación preparada para integrarse en pliego de contratación.
- **Territorio de datos UE**: AWS Irlanda, sin transferencia internacional fuera del EEE para datos de ciudadanos.

### 4.5. **Diferencia clave frente a competencia: tarjeta virtual nativa**

Las soluciones de transporte que pueden licitar a un municipio de este tamaño suelen ser:
- **Sistemas tradicionales** (Indra, GMV, Sice) → robustos pero caros (250k+ €), implantación >12 meses, sin app moderna.
- **Soluciones "app-only"** sin validador propio → dependen del concesionario; suelen ser solo recarga online.
- **App genérica del consorcio de transportes** → no es del municipio, no permite branding propio, datos no quedan en el Ayuntamiento.

**Nuestra propuesta es la única en su rango de coste que ofrece el sistema completo: app + validadores + admin + backend, todo bajo control del Ayuntamiento.**

## 5. Beneficios cuantificables

### 5.1. Para el ciudadano

- **Reducción de tiempo de subida al bus**: 1.2s con NFC vs 8s pagando en efectivo (medido en pilotos similares). Implica trayectos más rápidos y menos congestión en paradas.
- **0 desplazamientos** a punto físico para recargar.
- **Transparencia total** del saldo y consumo.
- **Resolución de incidencias** en horas, no semanas.

### 5.2. Para el operador

- **Eliminación parcial del manejo de efectivo** en el bus → menor riesgo, contabilidad automatizada.
- **Datos reales de demanda** por línea, hora, día → optimización de frecuencias.
- **Detección antifraude automatizada** vs revisión manual.

### 5.3. Para el Ayuntamiento

- **Cuadro de mando ejecutivo en tiempo real**: ingresos, uso, incidencias.
- **Trazabilidad fiscal completa** — fin de las cajas opacas.
- **Datos para política de movilidad**: dónde extender líneas, qué horarios reforzar.
- **Imagen modernizadora** ante la ciudadanía y comparable con grandes capitales.
- **Datos abiertos** (GTFS-RT en fase 2) — la red de transporte queda disponible en Google Maps y otras plataformas.

### 5.4. Métricas objetivo del piloto

| Indicador | Objetivo a 3 meses |
|---|---|
| Usuarios registrados en la app | 500+ |
| Validaciones por día | 200+ |
| % de validaciones sin incidencia | > 98% |
| Tiempo medio de validación NFC | < 1.5 s |
| Disponibilidad del sistema | > 99% |
| Satisfacción usuario (encuesta NPS) | > +30 |
| Reducción de tiempo de subida al bus | -50% vs pago efectivo |

Si NO se cumplen, el piloto se cierra sin coste adicional para el Ayuntamiento más allá del precio cerrado.

## 6. Retorno de inversión (ROI)

Modelo conservador a 3 años, asumiendo implantación completa tras piloto exitoso:

| Concepto | Año 1 | Año 2 | Año 3 |
|---|---:|---:|---:|
| Coste plataforma (piloto + extensión + soporte) | 65 000 € | 35 000 € | 35 000 € |
| Coste hardware validadores (15 unidades × 1 200 €) | 18 000 € | 0 € | 3 000 € (recambios) |
| **Coste total** | **83 000 €** | **35 000 €** | **38 000 €** |
| Ahorro contabilidad efectivo (estimado 40h/mes técnico) | 12 000 € | 14 000 € | 14 000 € |
| Reducción fraude (estimado 2-4% sobre recaudación) | 8 000 € | 10 000 € | 12 000 € |
| Captación nuevos usuarios (5% incremento) | 15 000 € | 20 000 € | 25 000 € |
| Subvenciones FEDER/Next Generation por digitalización | 30 000 € | — | — |
| **Retorno total** | **65 000 €** | **44 000 €** | **51 000 €** |
| **Balance acumulado** | **−18 000 €** | **−9 000 €** | **+4 000 €** |

A partir del año 3, el sistema **paga su mantenimiento y deja ahorro positivo**. A 5 años, el balance acumulado es positivo en aprox. **+50 000 €**, sin contar mejoras de servicio no cuantificables.

(Cifras son proyecciones razonables; el modelo financiero detallado y editable se entrega como ANEXO_FINANCIERO.xlsx en la oferta formal.)

## 7. Plan propuesto

| Fase | Duración | Hito |
|---|---|---|
| **Fase 0 — Convenio + acceso técnico** | 2-4 semanas | Firma contrato, alta dominio, AWS account, claves operador (si las hay) |
| **Fase 1 — Piloto operativo** | 3 meses | 1 línea, 2 buses, 500 usuarios objetivo |
| **Fase 2 — Evaluación y mejoras** | 1 mes | Análisis KPIs, encuestas, ajustes |
| **Fase 3 — Extensión a flota completa** | 4-6 meses | 100% líneas, todos los buses |
| **Fase 4 — Operación continua** | indefinida | Soporte, mantenimiento, nuevas features |

Si el piloto no convence, el Ayuntamiento puede **terminar el proceso aquí** sin más coste que el del piloto y manteniendo la propiedad del código entregado para usarlo o no según considere.

Detalle día-a-día en [`CRONOGRAMA.md`](CRONOGRAMA.md) y especificación piloto en [`PILOTO_PLAN.md`](PILOTO_PLAN.md).

## 8. Equipo

- **Arquitecto técnico**: [tu nombre], [perfil técnico breve].
- **Backend / DevOps**: equipo propio.
- **Mobile**: equipo propio.
- **Soporte L1/L2 piloto**: dedicación 4h/día respuesta < 4h en horario laboral, < 24h fines de semana.

## 9. Llamada a la acción

Solicitamos al Ayuntamiento:

1. Una **reunión técnica** con el equipo de movilidad para responder preguntas detalladas (1-2 horas).
2. Una **demostración presencial** del sistema funcionando (1 hora).
3. **Acceso a 2 autobuses y 1 línea** para el piloto.
4. **Designación de un DPO** del Ayuntamiento que firme la DPIA RGPD.
5. **Firma del convenio de piloto** con coste cerrado 22 500 € y criterios de éxito acordados.

Nada más. Sin compromiso de continuidad, sin penalizaciones por terminar tras piloto.

---

**Contacto técnico**: [email]
**Contacto comercial**: [email]
**Documentación técnica completa**: [enlace a repositorio privado bajo NDA]
**Fecha de la propuesta**: [a rellenar]

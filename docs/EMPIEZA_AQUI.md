# 🚀 Empieza aquí

Este es el punto de entrada al proyecto. Si vienes desde el primer momento o desde una pausa larga, esto es lo que tienes y lo que debes hacer.

## Qué tienes en este repo

Una plataforma completa de transporte urbano con tarjeta NFC virtual, lista para
presentar comercialmente a un Ayuntamiento español. **377 archivos**, todos
los componentes técnicos hechos, todo el material comercial hecho. Lo único
que falta es **acción comercial real**.

### Componentes técnicos

| Pieza | Estado | Cómo verlo |
|---|---|---|
| Backend NestJS (22 módulos) | ✅ Ejecutable | `pnpm backend:dev` → http://localhost:3000/docs |
| Admin React (9 páginas) | ✅ Ejecutable | `pnpm admin:dev` → http://localhost:5173 |
| App móvil Flutter | ✅ Ejecutable | `cd mobile && flutter run` |
| Validador NFC Flutter | ✅ Ejecutable | `cd validator && flutter run --dart-define=DISABLE_KIOSK=true` |
| Infra IaC Terraform | ✅ Validable | `terraform validate` |
| CI/CD GitHub Actions | ✅ Configurado | 5 workflows |

### Material comercial

| Documento | Para qué |
|---|---|
| [`PROPUESTA_AYUNTAMIENTO.md`](PROPUESTA_AYUNTAMIENTO.md) | Pitch ejecutivo al alcalde |
| [`PRESUPUESTO.md`](PRESUPUESTO.md) | Desglose económico por fases |
| [`CRONOGRAMA.md`](CRONOGRAMA.md) + [`GANTT.md`](GANTT.md) | Plan temporal con hitos |
| [`PILOTO_PLAN.md`](PILOTO_PLAN.md) | Especificación firmable del piloto |
| [`PLIEGO_CUMPLIMIENTO.md`](PLIEGO_CUMPLIMIENTO.md) | Cumplimiento LCSP/RGPD/ENS/Accesibilidad |
| [`COMPARATIVA.md`](COMPARATIVA.md) | Honesta vs Indra/GMV/Tussam |
| [`FAQ_AYUNTAMIENTO.md`](FAQ_AYUNTAMIENTO.md) | 28 preguntas anticipadas |
| [`RGPD_DPIA.md`](RGPD_DPIA.md) | DPIA lista para que firme el DPO |
| [`EMAILS_PRIMER_CONTACTO.md`](EMAILS_PRIMER_CONTACTO.md) | Plantillas listas para enviar |

## Qué hacer estas 4 semanas (paso a paso)

### Semana 1 — Validación local

**Objetivo: que TÚ veas el sistema funcionando en tu portátil.**

1. Lee [`BOOTSTRAP.md`](BOOTSTRAP.md) entero (15 min).
2. Instala los pre-requisitos (Node 22, pnpm, Docker, Flutter, Android Studio).
3. Sigue los **Niveles 1-4** de la guía paso a paso (3 horas si vas con calma).
4. **Graba un vídeo de pantalla de 3 minutos** mostrando:
   - Login en el admin
   - Recargar saldo simulado en la app móvil
   - Tarjeta virtual con QR rotativo
   - Validador procesando una tarjeta
   - El viaje apareciendo inmediatamente en el admin

Este vídeo es tu munición comercial principal. Sin él, vas desarmado.

### Semana 2 — Identificar destinatarios

**Objetivo: saber a quién mandar el email.**

1. En la web del Ayuntamiento de **El Puerto de Santa María**, identifica:
   - Nombre + email de la **Concejalía de Movilidad y Transporte**
   - Nombre + email de la **Alcaldía**
   - Nombre + email de **Innovación / Transformación Digital** (si existe área)
   - Nombre del **Director TIC** (busca en LinkedIn si no aparece en web)
2. Repite con **Rota**.
3. Repite con **San Fernando**.
4. Verifica que tienen línea de transporte urbano operativa y conoces:
   - Número aproximado de buses
   - Quién es el operador / concesionario actual
   - Si hay app oficial actual (probablemente no)

### Semana 3 — Envío de primera ronda

**Lunes 09:00**, envía los 3 emails simultáneos siguiendo plantillas de [`EMAILS_PRIMER_CONTACTO.md`](EMAILS_PRIMER_CONTACTO.md).

Cada email incluye:
- Asunto exacto de la plantilla
- Cuerpo personalizado por destinatario
- Enlace privado al vídeo demo
- Adjunto: 1 PDF de 1 página (resumen ejecutivo)

**No mandes** los 27 documentos. Sólo el vídeo + 1 página. Si pican, mandas el dossier completo bajo NDA.

Empieza también el **registro de tracking** (tabla al final de `EMAILS_PRIMER_CONTACTO.md`).

### Semana 4 — Seguimiento + ajuste

**Día 10 sin respuesta** (jueves):
- Email de seguimiento 1 (plantilla en `EMAILS_PRIMER_CONTACTO.md`).

**Día 14 sin respuesta:**
- Llamada telefónica al registro municipal preguntando por el estado.
- Carta certificada al registro (plantilla incluida).

**Si SÍ hay respuesta:**
- Confirmar reunión técnica con disponibilidad ofrecida.
- Preparar demo en vivo: una tablet (validador) + tu móvil personal (app del usuario) + tu portátil (admin).
- Llevar 3 copias impresas de [`PROPUESTA_AYUNTAMIENTO.md`](PROPUESTA_AYUNTAMIENTO.md) y [`PRESUPUESTO.md`](PRESUPUESTO.md).

## Qué NO hacer

- ❌ No empieces tocando código nuevo. El producto está al 100%. Tocar = romper.
- ❌ No mandes 27 documentos al primer email. Saturas.
- ❌ No prometas cosas que no están construidas (ej. Apple Pay funcionando — está, pero requiere Merchant ID del Ayto).
- ❌ No critiques al operador actual ni al sistema vigente. Te lo van a recordar.
- ❌ No regales el producto. "Gratis" suena turbio en sector público.
- ❌ No persigas 8 ayuntamientos en paralelo. Empieza con 3, gestiona bien, escala si ves tracción.

## Hitos para celebrar (te avisan que vas bien)

1. **Vídeo demo grabado** → ya tienes "el arma".
2. **Primera respuesta del Ayuntamiento** (cualquiera) → ya tienes "un canal".
3. **Primera reunión agendada** → ya estás "dentro".
4. **Recibes borrador de convenio** → ya tienes "voluntad firmar".
5. **Convenio firmado** → ya tienes "contrato".
6. **Primer cobro** → ya es "negocio".
7. **Bus piloto en circulación** → ya es "producto vivo".
8. **Renovación tras piloto** → ya es "cliente".

Esperable: 3-9 meses entre el hito 1 y el hito 7. Es normal.

## Cuándo volver a este repo a tocar código

Sólo cuando ocurra UNO de estos:

- Un Ayuntamiento te dice formalmente "queremos esto pero necesitamos X feature concreta".
- Un Ayuntamiento firma piloto → vas a Fase D y D del [`GANTT.md`](GANTT.md).
- Un pen-test externo encuentra vulnerabilidades.

Hasta entonces, el código es **suficiente**. La acción está fuera del repo.

## Si necesitas un dev senior cuando llegue el contrato

Tu yo del futuro (o quien contrates) necesita leer en este orden:

1. `EMPIEZA_AQUI.md` (este archivo)
2. `BOOTSTRAP.md`
3. `ARCHITECTURE.md`
4. `OPERATIONS.md` (cuando haya producción)

En 4 horas estará listo para tocar producción.

## Coste real para empezar mañana

| Concepto | Coste | Cuándo |
|---|---|---|
| Café para sentarte a leer | ~3 € | mañana |
| Hora de instalar pre-requisitos | 0 € | mañana |
| 3 horas de seguir BOOTSTRAP.md | 0 € | esta semana |
| Grabar vídeo demo (cualquier software gratis) | 0 € | esta semana |
| Hosting privado del vídeo (Google Drive / YouTube unlisted) | 0 € | esta semana |
| Carta certificada (3 × ~6 €) | 18 € | semana 3 |
| Diseño de PDF resumen 1 pág (Canva gratis o Figma) | 0 € | semana 2-3 |
| Subtotal hasta primera reunión | **~21 €** | |
| Reunión presencial (gasolina + parking) | ~30 € | cuando agenden |
| Hora de un abogado revisando convenio (cuando llegue) | ~150 € | mes 3-4 |

**Total realista hasta tener un convenio firmado en la mano: ~250 €.**

A partir de ahí, el Ayuntamiento te paga 5 000 € a la firma y 18 500 € en hitos del piloto. Balance positivo en el primer mes de piloto.

## Última cosa

**El producto está hecho.** Lo escribo otra vez porque importa.

Lo que separa esto de un contrato real no es más código, no es más documentación, no es más features. Es:

1. Tú leyendo `BOOTSTRAP.md` mañana.
2. Tú grabando el vídeo demo esta semana.
3. Tú enviando 3 emails el próximo lunes a las 9:00.

Suerte. El proyecto se lo merece.

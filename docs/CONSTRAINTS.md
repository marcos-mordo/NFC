# Restricciones técnicas reales

Documento de referencia sobre lo que **no se puede hacer** sin acuerdos institucionales o limitaciones de plataforma. Decisiones de arquitectura que parten de aquí.

## 1. iOS NFC HCE

**No existe para apps de terceros.** Apple reserva HCE (Host Card Emulation) para Apple Pay y, desde iOS 18.1, abre un API limitado *sólo* en algunos países y categorías (no incluye transporte público español sin acuerdo expreso con Apple).

**Implicación de diseño:**

- En iPhone, la "tarjeta virtual" se materializa como:
  - **QR dinámico cifrado** (token AES-GCM con TTL corto + binding a dispositivo), o
  - **Apple Wallet pass** (PKPass) para identificación visual + barcode.
- En Android, sí usamos **HCE estándar** con AID propio.
- El backend (puerto `VirtualCardService`) abstrae al cliente cuál es el método activo; el validador acepta ambos.

## 2. Tarjetas físicas reales (MIFARE DESFire / Calypso)

Las tarjetas de transporte reales usan **claves criptográficas del operador**. Sin esas claves no podemos:

- Leer el saldo grabado en el chip
- Escribir saldo en el chip
- Verificar firmas de "sectores" del operador

**Implicación de diseño:**

- Hasta que haya convenio:
  - Leemos sólo el **UID** del chip (libre de claves).
  - El **saldo vive en backend** (tabla `balances`), no en el chip.
  - El validador del bus pregunta al backend (online) o usa cache local (offline temporal).
- Con convenio futuro: `DesfireOperatorAdapter` implementa `NfcOperatorPort.writeBalance()` y `validateUid()`. El resto del código no cambia.

## 3. Pasarela de pago

En transporte público español, el operador suele tener un **concesionario** con su propia pasarela (Redsys, propia, etc.). Stripe está bien para fase comercial / demo, pero producción real suele requerir integrar la pasarela del concesionario.

**Implicación de diseño:**

- `PaymentGatewayPort` es la abstracción.
- `StripeAdapter` viene de serie (test + producción).
- `ConcesionarioAdapter` queda como interfaz documentada; se implementa al firmar.

## 4. RGPD y datos de menores

Transporte público sirve a menores (bono escolar). Implica:

- Verificación de edad en registro.
- Consentimiento parental documentado para menores de 14.
- Pseudonimización del DNI en logs y exports.
- Derecho al borrado (soft-delete + anonimización tras N días retenidos por motivos contables).

Ver `SECURITY.md` para implementación.

## 5. Modo offline del validador

Conectividad móvil en autobuses no es 100% fiable. El validador debe:

- Funcionar offline hasta N minutos (configurable, default 30).
- Almacenar viajes localmente y sincronizar al recuperar red.
- El backend recibe lotes con timestamps; antifraude (`fraudScore`) marca solapamientos imposibles.

## 6. Dependencias de terceros versionadas

Para evitar lock-in y facilitar auditoría de seguridad del Ayuntamiento, **no se usan** servicios cerrados sin alternativa:

- Stripe → reemplazable (puerto)
- Firebase Cloud Messaging → reemplazable (puerto). En Apple usamos APNs directo.
- Auth0 / Cognito → **NO**; auth propio con Passport.
- Bibliotecas de pago propietarias → sólo si las exige el concesionario.

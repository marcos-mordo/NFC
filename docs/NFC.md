# NFC — Diseño técnico

## Tres modalidades simultáneas

| Tipo            | Soporte   | Lectura | Escritura | Notas |
|-----------------|-----------|---------|-----------|-------|
| Tarjeta física  | Android + iOS | UID (libre) | Solo con claves operador (no por defecto) | Saldo en backend |
| Tarjeta virtual HCE | Android | App emula tarjeta | — | AID propio |
| Tarjeta virtual QR  | iOS (y Android fallback) | Escaneo del validador | — | Token cifrado dinámico |

## Flujo: usuario escanea su tarjeta física con el móvil

```
[App móvil] reader NFC → UID en hex
   ↓
POST /v1/cards/scan { uid }
   ↓
[CardsService.scanUid]
   ├─ NfcOperatorPort.validateUid(uid)
   │    Mock: regex check → MIFARE_DESFIRE
   │    DesfireAdapter (futuro): valida sectores del operador
   └─ devuelve Card + Balance
```

## Flujo: app móvil HCE Android al pasar por validador

```
[Validador] APDU SELECT AID → app HCE responde
   ↓
[App HCE] obtiene token activo de memoria (emitido por backend, TTL 5 min)
   ↓
[Validador] envía token al backend:
POST /v1/trips/board { virtualToken, validatorId }
   ↓
[TripsService.board]
   ├─ VirtualCardsService.resolveToken(token)
   │    decrypt AES-GCM + verifica exp + rotation + device fingerprint
   ├─ verifica antifraude (anti-replay 5s mismo validador, anti-clonación 60s otro validador)
   ├─ aplica saldo atómicamente (optimistic lock)
   └─ devuelve { allow: true, newBalance, fraudScore }
```

## Flujo: iOS con QR dinámico

iOS no permite HCE para apps de terceros.

```
[App iOS] cada 60s solicita token fresco:
POST /v1/virtual-cards/:id/token  → { token, expiresAt }
   ↓
La app muestra el token como QR code (mejora UX: anima el QR cuando va a expirar)
   ↓
[Validador] cámara escanea QR
   ↓
POST /v1/trips/board { virtualToken: <leído>, validatorId } → mismo flujo que HCE
```

## Antifraude

Implementado en `TripsService.board`:

- **Anti-rebote (5s mismo validador)**: ignora silenciosamente lecturas repetidas.
- **Anti-clonación (60s otros validadores)**: marca el viaje con `fraudScore=80` y `fraudReasons=['multi_validator_60s']`. No rechaza el viaje (el usuario podría cambiar de bus); deja huella para revisión.
- **(Fase 4)** ML basado en patrones temporales/geográficos.

## Validación offline del validador

El validador es un dispositivo físico (terminal). Diseño:

- Cache local del estado de las últimas N tarjetas vistas.
- Si pierde conectividad: acepta hasta 30 min con cache. Cada viaje queda en cola.
- Al recuperar red, sincroniza lotes con timestamps.
- Backend dedup vía `idempotencyKey: trip-${localValidatorEventId}`.

## Decisión: saldo en backend, no en chip

Mientras no haya convenio con el operador:
- No tenemos claves para escribir el chip.
- Aunque tuviéramos `NfcOperatorPort.writeBalance` real, las migraciones de saldo en chip son lentas y producen inconsistencias frente al backend si hay desconexión.
- El backend es la fuente de verdad. El chip solo identifica.

Cuando haya claves operador:
- `DesfireOperatorAdapter` implementa `writeBalance`.
- El validador escribe en el chip "cache" del saldo backend (lectura más rápida en validadores offline).
- El backend sigue siendo source of truth para arbitraje.

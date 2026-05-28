# Comparativa con soluciones de referencia

Honesto y verificable. Las debilidades de nuestra propuesta también están listadas.

## Referencias del mercado español

| Solución | Quién | Para qué tipo de operador |
|---|---|---|
| **EMT Madrid app** | Indra | Operador metropolitano grande |
| **Tussam Sevilla** | Tussam + GMV | Operador metropolitano grande |
| **T-Mobilitat / TMB Barcelona** | TMB + Idemia | Operador metropolitano grande con consorcio |
| **MoBitram (Bilbobus, etc.)** | Sice | Operador metropolitano mediano |
| **Tarjeta T-Card EMT/Soller/Manacor** | Diferentes proveedores | Pueblos / municipios pequeños |
| **Consorcios de transporte (CTA Andalucía)** | Soluciones varias | Interurbano |
| **Soluciones SaaS internacionales (Modeshift, Cubic)** | Multinacional | Grandes redes |

## Tabla comparativa

| Característica | Nuestra propuesta | Indra / EMT Madrid | GMV / Tussam | Solución mínima T-Card |
|---|---|---|---|---|
| App móvil ciudadano (iOS+Android) | ✅ | ✅ | ✅ | 🟡 (a veces solo web) |
| Tarjeta virtual NFC (HCE Android) | ✅ | ✅ | ✅ | ❌ |
| Tarjeta virtual QR iOS | ✅ | 🟡 | 🟡 | ❌ |
| Recarga con Apple Pay / Google Pay | ✅ | ✅ | 🟡 | ❌ |
| Apple/Google Wallet passes | ⏳ Fase 2 | ✅ | 🟡 | ❌ |
| Validadores propios | ✅ | ✅ | ✅ | ❌ (depende operador) |
| Modo offline 30min validador | ✅ | ✅ | ✅ | N/A |
| Panel administrativo del Ayto. | ✅ | 🟡 (suele ser del operador) | 🟡 | ❌ |
| Datos en tiempo real al Ayto. | ✅ | 🟡 (vía operador) | 🟡 | ❌ |
| Audit logs RGPD completos | ✅ | ✅ | ✅ | 🟡 |
| 2FA admin obligatorio | ✅ | ✅ | ✅ | ❌ |
| Antifraude integrado | ✅ | ✅ | ✅ | ❌ |
| GTFS-RT abierto | ⏳ Fase 2 | ✅ | 🟡 | ❌ |
| Soporte Bono escolar / Social | ⏳ Fase 3 | ✅ | ✅ | ❌ |
| Coste inicial total | **~120 k€** | 250-500 k€ | 200-400 k€ | 30-60 k€ |
| Coste anual recurrente | **~51 k€** | 80-150 k€ | 60-120 k€ | 10-30 k€ |
| Tiempo a producción | **3-9 meses** | 12-24 meses | 12-18 meses | 3-6 meses |
| Vendor lock-in | **Bajo** (OSS) | Alto | Alto | Medio |
| Código propiedad del Ayto. | **Sí (acordable)** | No | No | Variable |
| Localización servidor UE | ✅ | ✅ | ✅ | Variable |
| Auditoría OWASP ASVS L2 | ✅ 88% autoauditado | Sí (certificada) | Sí (certificada) | ❌ típicamente |
| Adaptable a flota pequeña (1-5 buses) | ✅ | ❌ (sobredimensionado) | ❌ | ✅ |
| Adaptable a flota grande (50+ buses) | 🟡 (escalable, sin probar a esa escala) | ✅ | ✅ | ❌ |

## Posicionamiento honesto

### Donde GANAMOS claramente

1. **Coste/valor**: producto comparable a Indra/GMV a 1/3 del precio.
2. **Tiempo a producción**: 3-9 meses vs 12-24.
3. **Sin lock-in**: stack open source, código del Ayto.
4. **Adaptado a operador mediano-pequeño**: no sobredimensionado.
5. **Datos del Ayto. en el Ayto.**: no en el silo del operador.
6. **Adaptado al ciudadano moderno**: tarjeta virtual NFC desde día 1, no como "feature pendiente".

### Donde EMPATAMOS

1. Funcionalidad core (boarding NFC, recargas, panel admin).
2. Cumplimiento RGPD y seguridad.
3. Disponibilidad técnica (SLA 99%+).

### Donde PERDEMOS (en honestidad)

1. **Trayectoria**: Indra/GMV llevan décadas en esto. Nosotros somos nuevo entrante.
2. **Casos de éxito**: ellos tienen 20+ municipios desplegados. Este es nuestro primer despliegue real (de ahí el piloto).
3. **Auditorías externas certificadas**: ellos las tienen firmadas; nosotros autoauditados (la externa la pagamos como parte del proyecto).
4. **Soporte 24/7**: ellos tienen estructura para guardia continua; nosotros ofrecemos guardia menor — adecuado a flota piloto, no a metropolitana grande.
5. **Equipo grande**: ellos pueden movilizar 30 personas; nosotros somos un equipo más reducido (mitiga el riesgo el coste menor + el código abierto).
6. **Integración con sistemas legacy del Ayto.** (ERP, padrón): no la hemos hecho aún. Es trabajo de integración específico que se valoraría en Fase 3.

### Donde EXPLÍCITAMENTE NO COMPETIMOS

- Redes de transporte interurbano con varios operadores y consorcios. Eso es otro problema, requiere capas que no hemos diseñado.
- Tarjetas físicas con criptografía MIFARE DESFire / Calypso completa. Sin acceso a las claves del operador, nuestra propuesta usa el chip como identificador y el saldo va en backend. Solución legítima, pero a un operador que ya tiene sus claves esto podría sonar a "menos".

## ¿Cuándo elegir nuestra propuesta vs Indra/GMV?

**Elige a Indra/GMV si:**
- Tienes flota > 50 autobuses y crecimiento previsto.
- Tienes presupuesto > 300 k€ inicial.
- Tienes contrato con concesionario que exige proveedor "tradicional".
- Necesitas integrar varios consorcios y operadores.

**Elige NUESTRA propuesta si:**
- Tienes flota < 30 autobuses (caso de El Puerto, ~15).
- Presupuesto controlado (< 150 k€ inicial).
- Quieres que el código y los datos sean tuyos.
- Quieres modernidad de tarjeta virtual desde día 1.
- Quieres un piloto de 3 meses para validar antes de comprometerte.
- Quieres romper la dependencia del concesionario para datos.

## El Puerto encaja en el segundo caso

El Puerto de Santa María:
- ~89 000 habitantes.
- Flota urbana ~15 buses.
- Concesionario único histórico.
- Sin app oficial actual.
- Sin tarjeta virtual.
- Presupuesto municipal de movilidad moderado.
- Imagen modernizadora del Ayto. actual valora estos proyectos.

→ encaja exactamente en el perfil donde la propuesta tradicional grande estaría sobredimensionada y la nuestra está dimensionada al milímetro.

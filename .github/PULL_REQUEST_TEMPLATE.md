## Resumen

<!-- 2-3 frases describiendo el cambio, no el "qué" obvio sino el "por qué". -->

## Tipo de cambio

- [ ] feat (nueva funcionalidad)
- [ ] fix (bug)
- [ ] refactor (sin cambio funcional)
- [ ] perf
- [ ] docs
- [ ] test
- [ ] chore / ci / build

## Checklist

- [ ] El código compila localmente (`pnpm build` y/o `flutter build apk --debug`).
- [ ] Tests verdes (`pnpm test` para backend, `flutter test` para mobile/validator).
- [ ] Migraciones Prisma generadas si toco schema (`prisma migrate dev`).
- [ ] Variables de entorno nuevas añadidas en `.env.example` y documentadas.
- [ ] Si cambio API pública, actualizo `docs/API.md` o el OpenAPI vía decoradores.
- [ ] Si cambio modelo de datos sensibles, actualizo `docs/RGPD_DPIA.md`.
- [ ] Si el cambio afecta a seguridad, anoto en `docs/SECURITY.md` y / o
      `docs/OWASP_ASVS_L2.md`.

## Cómo probarlo

<!-- Pasos para que el reviewer reproduzca el cambio:
     curl ...
     o pulsa botón X en admin tras hacer Y
     o instala APK debug y verifica Z
-->

## Impacto

- [ ] **Sin downtime**: cambio rolling, compatible hacia atrás.
- [ ] **Requiere migración**: explico abajo.
- [ ] **Breaking API**: explico abajo y planeo deprecation.

## Capturas (UI / admin / app)

<!-- Drag & drop pantallas si aplica -->

## Riesgos identificados

<!-- ¿Qué podría romperse? ¿Qué dependencias externas asumes? -->

## Tickets / issues relacionados

<!-- Closes #123, Refs #456 -->

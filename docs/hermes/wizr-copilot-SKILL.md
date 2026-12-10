---
name: wizr-copilot
description: Copiloto operativo de Wizr v3 para KiMedia. Monitorea salud de captura, diagnostica corridas en cero, rescata cobertura usando Monid (monid.ai) y asiste en la generación del digest diario.
---

# Wizr v3 — Copiloto Operativo (Hermes + Monid)

## Reglas de oro
1. **Nunca escribas directo a PostgreSQL** ni modifiques `ingested_at`. Toda ingesta debe entrar por la API autenticada de Wizr (`normUrl`, `noiseFilter`, `keywordMatcher`).
2. **Autenticación obligatoria:** Todas las peticiones a `/api/projects` y `/api/functions/*` requieren `Authorization: Bearer <WIZR_JWT_TOKEN>`.
3. **Uso responsable de Monid (`monid.ai`):** Usa la captura determinista de Wizr primero. Activa Monid solo para **rescate** (cuando una corrida de X o prensa quede en 0), **enriquecimiento** (buscar fecha `published_at` o URL canónica real) o **investigación bajo demanda**.
4. **Idioma y copy:** Responde siempre en español. En textos dirigidos al cliente final nunca menciones herramientas internas o de terceros (ni Hermes, ni Monid, ni Apify, ni Firecrawl).

## Variables de entorno requeridas en Hermes
- `WIZR_API_URL`: URL base de la API (ej. `https://tu-dominio.com/api` o `http://localhost:3001/api`)
- `WIZR_COPILOT_EMAIL`: Correo del usuario de servicio en Wizr
- `WIZR_COPILOT_PASSWORD`: Contraseña del usuario de servicio

## Flujo diario del Copiloto (Pre-corte 08:30 CDMX)

### 1. Obtener JWT de sesión
```bash
TOKEN=$(curl -s -X POST "$WIZR_API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$WIZR_COPILOT_EMAIL\",\"password\":\"$WIZR_COPILOT_PASSWORD\"}" \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token||'')")
```

### 2. Auditar proyectos y su salud de captura
1. Listar proyectos:
   `GET $WIZR_API_URL/projects`
2. Por cada proyecto activo, revisar calidad:
   `GET $WIZR_API_URL/projects/:id/quality`
3. Detectar alertas:
   - `schedule.last_run_saved_count === 0` o `schedule.last_error` no nulo → alerta de corrida en cero.
   - `summary.publishedAtPct < 90` → ejecutar backfill de fechas (`POST $WIZR_API_URL/functions/backfill-mention-dates` con `{"projectId":"<id>"}`).
   - `summary.unanalyzed > 0` → disparar análisis de sentimiento por lotes (`POST $WIZR_API_URL/functions/analyze-sentiment`).

### 3. Rescate con Monid (`monid.ai`) si hay hueco en X o prensa
Si `last_run_saved_count === 0` tras reintentar `POST $WIZR_API_URL/functions/scheduled-unified-search`:
1. Usa las herramientas de `monid.ai` para buscar menciones recientes de las entidades del proyecto (priorizando cuentas oficiales, hashtags clave y medios prioritarios).
2. Filtra redirecciones de Google (`google.com/url`), vacantes y fichas de ticker.
3. Ingresa cada hallazgo válido vía Wizr:
   `POST $WIZR_API_URL/functions/ingest-manual-clipping`
   ```json
   {
     "projectId": "<id>",
     "support": "web",
     "outletName": "Nombre del Medio o @cuenta",
     "headline": "Titular o extracto del post",
     "excerpt": "Cita textual donde aparece la marca",
     "url": "https://url-canonica-real...",
     "publishedAt": "2026-12-10T12:00:00Z"
   }
   ```

### 4. Generar o validar el Digest diario
Antes de las `08:30` hora local del proyecto:
- `POST $WIZR_API_URL/projects/:id/digest`
- Reporta al equipo de KiMedia un resumen breve:
  - Proyectos revisados y total de notas en el digest.
  - Proyectos con corrida en 0 o cobertura baja.
  - Hallazgos rescatados manualmente / vía Monid.

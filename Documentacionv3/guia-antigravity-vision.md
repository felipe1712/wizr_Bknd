Visión integral de Wizr

---

## 0. Reglas de oro (léelas antes de escribir código)

1. **Todo aquí es una PROPUESTA.** Nada está aprobado. Las decisiones abiertas de la §8 las toma Jesús Caudillo (KiMedia). No implementes un ticket que dependa de una decisión abierta sin confirmarla.
2. **Actinver es solo UN caso de uso.** Es un cliente importante con historia larga (digest diario de prensa y redes) y sirvió como evidencia de la calidad de captura. **No** diseñes el modelo, la navegación ni los entregables alrededor de Actinver. Wizr es multi-cliente y multi-tipo de uso (ver «Tipo de uso» en §2).
3. **El orden importa.** Primero listening fiable → luego entregables → benchmark reducido → netnografía al final. No adelantes netnografía ni nuevas vistas de análisis mientras la captura no se pueda defender con métricas.
4. **El repositorio está conectado a Lovable.** Lovable sincroniza commits con su editor. No reescribas historial publicado (force-push, rebase o squash de commits ya empujados). En Radar, `AGENTS.md` indica además no editar a mano `supabase/migrations/`, `drizzle/` ni archivos generados; pídelo vía Lovable.
5. **Idioma de producto:** español, con un glosario único (§2). La copia visible para el usuario no nombra herramientas ni modelos de terceros (regla ya vigente en Radar: decir «motor de extracción / análisis»).
6. **Nada de este documento modificó Wizr.** Las rutas citadas existen en los zips revisados; producción puede ir por delante (ver §3.4).

---

## 1. Qué es Wizr

**Wizr** (wizr.mx, «Inteligencia Estratégica») es la plataforma de KiMedia para convertir conversación pública en inteligencia para clientes. Tiene tres componentes:

| Componente | En una frase |
|---|---|
| **Listening** | Capturar y analizar con regularidad lo que se dice de unas entidades en prensa y redes, y entregarlo (digest, alertas, informe). |
| **Benchmark** | Comparar el desempeño de los canales propios de una marca contra su competencia (KPI de página y contenido). Datos desde exportes Excel de Fanpage Karma. |
| **Netnografía** | Leer a fondo los comentarios de un conjunto acotado de publicaciones (narrativas, arquetipos, citas) y producir un estudio. |

### 1.1 Stack y repositorios

Wizr en producción es el resultado de **tres códigos consolidados**, todos construidos en **Lovable**:

| Carpeta revisada | Qué es | Stack |
|---|---|---|
| `v_cb72/wizr-57eb2591-main` | **Wizr principal, versión más nueva.** Listening, reportes, benchmark. | Vite 5 + React 18 + React Router 6 + Tailwind 3 + shadcn/ui (Radix) + TanStack Query + Zustand + Recharts + Framer Motion + **Supabase** (Auth, Postgres, Edge Functions en Deno). Tokens de color HSL en `src/index.css`. |
| `v_2954/wizr-57eb2591-main` | Versión anterior del mismo repo (sin Buscador). | Igual. Ignorar salvo para comparar. |
| `v_8e99/radar-de-conversaciones-main` | **Radar de conversaciones**: la herramienta de netnografía. | **TanStack Start** (React 19, TanStack Router con rutas por archivo) + Tailwind 4 (tokens oklch en `src/styles.css`) + Supabase (Lovable Cloud) + **drizzle** (`drizzle/schema.ts`, `drizzle.config.ts`). Acceso a datos por *server functions* en `src/lib/listening.functions.ts`. |

Integraciones (Wizr): Apify (scraping de redes), Bright Data, Firecrawl, Google News, YouTube API, RapidAPI (TikTok), un LLM para clasificación y reportes, PDFShift (PDF) y Fanpage Karma (Excel). Ver `supabase/functions/` en `v_cb72` (p. ej. `apify-scrape`, `scheduled-unified-search`, `fanpage-karma`, `generate-smart-report`, `ingest-manual-urls`, `parse-intent`).

---

## 2. Glosario

| Término | Definición (en esta visión) | Hoy en código |
|---|---|---|
| **Cliente** | Para quién se hace el trabajo (marca, gobierno, institución, persona). Raíz de todo. | Tabla `clients` (incluye `client_type` = `branded`/`benchmark`, `services_enabled` jsonb). Hoy solo la usa Benchmark. |
| **Proyecto** | Un encargo de un cliente, con uno o más **componentes** encendidos. | Tabla `projects` (campo `tipo`: `monitoreo`/`investigacion`/`crisis`/`benchmark`). **No tiene `client_id`.** |
| **Componente** | Listening, Benchmark o Netnografía. Se activa por proyecto. | No existe como concepto; cada componente tiene objetos propios. |
| **Tipo de uso** | Marca/financiero, gobierno, institución/ONG, crisis, campaña, inteligencia competitiva, marca personal, investigación. Define la *receta* (medios, cuentas, umbrales, periodo). | Parcialmente en `projects.tipo`. |
| **Entidad** | Lo que se sigue: marca, persona, institución, tema, evento. | Tabla `entities` (`nombre`, `tipo`, `aliases`, `palabras_clave`, `platform_keywords`). |
| **Término** | Palabra clave, alias o exclusión que define cuándo algo es una mención de una entidad. | Arrays en `entities` (`palabras_clave`, `aliases`); no hay exclusiones explícitas. |
| **Fuente** | Dónde se busca: medio de prensa, plataforma, cuenta oficial, URL de post. | Disperso: `project_search_schedules.platforms`; en Radar, tabla `sources` (URLs de posts). |
| **Perfil** | Cuenta en una red que se compara en benchmark (propia o competencia). | Tabla `fk_profiles` (`is_own_profile`, `is_competitor`, `classification_status`, `client_id`, `project_id`, `ranking_id`). |
| **Mención** | Pieza capturada que nombra una entidad. | Tabla `mentions` (`url`, `published_at`, `sentiment`, `relevance_score`, `matched_keywords`, `created_at`). |
| **Captura / corrida** | Ejecución de búsqueda programada o manual. | `social_scrape_jobs`, `project_search_schedules`, `social_results`. |
| **Bandeja** | Lista de menciones nuevas para marcar como relevantes o descartar antes de analizar/entregar. *(Propuesta.)* | Parcial: `mentions.is_read`, `is_archived`; UI `MentionsHubTab.tsx`. |
| **Análisis** | Sentimiento, temas, narrativas, volumen, comparativos. | Edge functions `analyze-*`; páginas en `src/pages/dashboard/`. |
| **Entregable** | Lo que recibe el cliente: digest, informe, portal, alerta, estudio. | `shared_reports`, `thematic_cards`, generadores en `src/components/reports/`. |
| **Digest** | Brief periódico (a menudo matutino), agrupado por tema, con medio, soporte, titular, cita y URL canónica; réplicas de agencia juntas. *(Propuesta.)* | No existe en Wizr; hoy se arma a mano (chat/presentación). |
| **Estándar de cobertura (estándar de oro)** | Lo que el cliente espera recibir (su lista de medios, cuentas y ventana horaria). Contra eso se mide la cobertura. | No existe. |
| **Ventana** | Intervalo horario que cubre un entregable (p. ej. de 08:30 a 08:30). | No existe; filtros de fecha genéricos (`useDateRangeFilter.ts`). |
| **Regularidad / Cobertura / Relevancia / Fecha fiable / Puntualidad** | Métricas de calidad del listening (§5.1). | No se miden. |
| **Frescura / Clasificación completa** | Métricas de calidad del benchmark. | Parcial: `UnclassifiedProfilesDialog.tsx`. |
| **Estudio** | Unidad de netnografía (lectura rápida o a fondo) sobre URLs de posts. | Radar: tabla `studies` (`kind`, `client` texto libre, `topic`). |
| **Señales Virales** | Sección en producción con tendencias externas. Su futuro es una decisión abierta. | No está en los zips. |
| **Portal** | Vista en vivo para el cliente. Hoy hay portales en Lovable por cliente, con carga lenta. | `shared_reports` + ruta pública `/r/:token`. |
| **Parrilla** | Grilla de contenidos en Notion. Fuera de Wizr hoy; se alimentaría después. | No existe. |

---

## 3. Modelo de dominio

### 3.1 Hoy (verificado en código)

Tablas reales en `v_cb72/wizr-57eb2591-main/src/integrations/supabase/types.ts`:

- **Sistema:** `profiles`, `user_roles`, `access_requests`.
- **Listening:** `projects`, `entities`, `mentions`, `post_comments`, `social_scrape_jobs`, `social_results`, `project_search_schedules`, `auto_save_configs`, `alert_configs`, `alert_notifications`, `thematic_cards`.
- **Benchmark:** `clients`, `fk_profiles`, `fk_profile_kpis`, `fk_posts`, `fk_daily_top_posts`, `rankings`.
- **Entregables:** `shared_reports`, `smart_report_jobs`.

Tablas de Radar en `v_8e99/radar-de-conversaciones-main/src/integrations/supabase/types.ts` (y `drizzle/schema.ts`): `studies`, `sources`, `comments`, `analyses`, `comment_labels`.

**Problemas del modelo actual que la visión resuelve:**

1. `projects` **no tiene `client_id`**: listening no sabe para qué cliente trabaja.
2. Benchmark cuelga de `clients` (y en parte de `rankings`, módulo heredado); `fk_profiles` tiene a la vez `client_id`, `project_id` y `ranking_id`: tres raíces posibles.
3. Radar vive en **otra base** y su `studies.client` es texto libre, sin relación con `clients`.
4. `mentions` tiene `published_at` y `created_at`, pero en un caso medido `published_at` se llenó en muy pocas filas y la fecha mostrada era un sello de reimportación. Falta un `ingested_at` explícito e inmutable y la regla de no sobrescribirlo.
5. No hay concepto de fuente/medio propio, de exclusiones, de ventana, de digest ni de métricas de calidad.

### 3.2 Propuesto (boceto, sujeto a §8)

```
clients 1─* projects 1─* project_components (listening | benchmark | netnography)
projects 1─* entities 1─* terms
projects *─* sources            (medios, plataformas, cuentas, URLs)
entities 1─* profiles           (perfiles propios / competencia para benchmark)
projects 1─* capture_runs 1─* mentions   (listening)
profiles 1─* profile_kpis, profile_posts (benchmark, desde Excel FK)
projects 1─* studies 1─* study_sources 1─* comments 1─* comment_labels (netnografía)
projects 1─* deliverables 1─* deliverable_runs (digest, informe, portal, alerta, estudio)
projects 1─* quality_snapshots   (regularidad, cobertura, relevancia, fecha, frescura)
```

### 3.3 Esquema Supabase sugerido (boceto; NO aplicar sin aprobación)

```sql
-- PROPUESTA. Reutiliza tablas existentes donde se puede (comentarios).

-- 1) Cliente como raíz: añadir client_id a projects (hoy no existe)
alter table projects add column client_id uuid references clients(id);
-- use_case reemplaza/complementa projects.tipo
alter table projects add column use_case text check (use_case in
  ('marca','gobierno','institucion','crisis','campana','competitiva','marca_personal','investigacion'));

-- 2) Componentes encendidos por proyecto
create table project_components (
  project_id uuid references projects(id) on delete cascade,
  component text check (component in ('listening','benchmark','netnography')),
  config jsonb not null default '{}',
  enabled boolean not null default true,
  primary key (project_id, component)
);

-- 3) Términos con exclusiones (hoy son arrays en entities)
create table terms (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references entities(id) on delete cascade,
  value text not null,
  kind text check (kind in ('keyword','alias','exclusion','handle','hashtag')),
  required_brand boolean default false  -- p.ej. un vocero solo cuenta junto a la marca
);

-- 4) Fuentes explícitas (medios prioritarios, cuentas, plataformas)
create table sources (
  id uuid primary key default gen_random_uuid(),
  kind text check (kind in ('media','platform','account','post_url')),
  name text, domain text, platform text, handle text, url text,
  media_type text,  -- nacional, regional, financiero, internacional...
  support text      -- web, impreso, radio, tv
);
create table project_sources (
  project_id uuid references projects(id) on delete cascade,
  source_id uuid references sources(id) on delete cascade,
  priority int default 0,
  primary key (project_id, source_id)
);

-- 5) Fechas fiables en menciones (hoy: published_at casi vacío, created_at reescribible)
alter table mentions add column ingested_at timestamptz not null default now();
alter table mentions add column canonical_url text;
alter table mentions add column source_id uuid references sources(id);
alter table mentions add column capture_run_id uuid;  -- o reutilizar social_scrape_jobs.id
-- regla: ingested_at nunca se actualiza al reimportar.

-- 6) Perfiles de benchmark anclados al núcleo (hoy fk_profiles tiene client_id/project_id/ranking_id)
--    Propuesta: conservar fk_profiles, añadir entity_id y deprecar ranking_id.
alter table fk_profiles add column entity_id uuid references entities(id);

-- 7) Entregables
create table deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete cascade,
  kind text check (kind in ('digest','report','portal','alert','study')),
  template text, schedule text,         -- cron o "08:30 L-V"
  window_start time, window_end time,   -- ventana del digest
  channel text,                         -- email, whatsapp, portal...
  config jsonb default '{}'
);
create table deliverable_runs (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid references deliverables(id) on delete cascade,
  period_start timestamptz, period_end timestamptz,
  status text, ready_at timestamptz, content jsonb, public_token text
);

-- 8) Métricas de calidad por proyecto y periodo
create table quality_snapshots (
  project_id uuid references projects(id) on delete cascade,
  day date,
  runs int, runs_zero int, new_mentions int,
  relevant_pct numeric, published_at_pct numeric,
  coverage_pct numeric,       -- contra el estándar de oro, si existe
  digest_ready_at timestamptz,
  primary key (project_id, day)
);

-- 9) Netnografía en la misma base (hoy en Radar, otra base)
--    Migrar studies/sources/comments/analyses/comment_labels con study.project_id.
```

**Reutilizar, no duplicar:** `entities`, `mentions`, `alert_configs`, `alert_notifications`, `project_search_schedules`, `fk_*`, `shared_reports`. Aplica RLS por cliente/proyecto igual que hoy.

### 3.4 Advertencia sobre producción

En producción ya existe un módulo **Netnografía** (Estudios, Señales Virales, Metodología) dentro de la interfaz de Wizr que **no está en `v_cb72`**. Antes de migrar, obtén el código vigente de producción y compara.

---

## 4. Arquitectura de información y rutas

### 4.1 Hoy (rutas en `v_cb72/.../src/App.tsx`, menú en `src/components/layout/AppSidebar.tsx`)

| Menú | Ruta | Página |
|---|---|---|
| Inicio | `/dashboard` | `src/pages/dashboard/DashboardHomePage.tsx` |
| Definir | `/dashboard/configuracion` | `ConfiguracionPage.tsx` |
| Capturar | `/dashboard/fuentes` | `FuentesPage.tsx` |
| Analizar | `/dashboard/analizar?v=panorama\|semantica\|comparativa\|influenciadores` | `AnalisisPage.tsx` (monta `InsightsPage`, `SemanticaPage`, `ComparativaPage`, `InfluenciadoresPage`) |
| Reportar | `/dashboard/reportes` | `ReportesPage.tsx` |
| Proyectos | `/dashboard/proyectos` | `ProjectsPage.tsx` |
| Buscador | `/dashboard/search` | `Search.tsx` |
| Clientes (Benchmark) | `/dashboard/performance` | `PerformancePage.tsx` → `src/components/clients/ClientDetail.tsx` |
| (botón) Nuevo proyecto | `/nuevo-proyecto` | `src/pages/ProjectWizard.tsx` |
| Reporte público | `/r/:token` | `src/pages/PublicReportPage.tsx` |
| Netnografía | (producción; no en el zip) | Radar: `src/routes/index.tsx`, `estudios.index.tsx`, `estudios.$studyId.tsx`, `presentacion.$studyId.tsx`, `metodologia.tsx` |

Redirecciones heredadas en `App.tsx`: `panorama`, `semantica`, `comparativa`, `influenciadores`, `rankings`, `tendencias`, `alertas`.

### 4.2 Propuesto: 4 secciones

```
/inicio                      Qué hacer hoy, proyectos recientes, alertas, calidad
/proyectos                   Lista (filtro por cliente, tipo de uso, componente)
/proyectos/:id               Resumen del proyecto (calidad + entregables)
/proyectos/:id/definir       Entidades, términos, fuentes, perfiles, componentes
/proyectos/:id/capturar      Captura única + bandeja (listening); importar FK (benchmark); URLs (netnografía)
/proyectos/:id/analizar      Vistas según componentes activos, filtros globales
/proyectos/:id/reportar      Entregables del proyecto: digest, informe, portal, alertas, estudios
/proyectos/:id/ajustes       Programación, permisos, borrado
/clientes                    Directorio; cada cliente lista sus proyectos
/clientes/:id
/metodologia                 Una página para los tres componentes
/r/:token                    Portal / reporte público (se conserva)
```

Mapeo: `configuracion`→`definir`, `fuentes`+`search`→`capturar`, `performance`→proyectos con componente benchmark, Netnografía/Estudios→proyectos con componente netnografía, Señales Virales→*decisión abierta*.

---

## 5. Componentes: qué conservar, fusionar o recortar

### 5.1 Listening

**Conservar / construir**

| Módulo | Hoy en código |
|---|---|
| Definir entidades y términos | `src/components/entities/EntityForm.tsx`, `EntityList.tsx`, `src/hooks/useEntities.ts` |
| Captura programada única | `supabase/functions/scheduled-unified-search/`, `src/components/fuentes/UnifiedSearch.tsx`, `ScheduledSearchConfig.tsx`, `src/hooks/useSearchSchedule.ts` |
| Bandeja | `src/components/fuentes/MentionsHubTab.tsx`, `src/hooks/useMentions.ts` |
| Alertas | `src/components/alertas/AlertConfigDialog.tsx`, `AlertsSidePanel.tsx`, `src/hooks/useAlerts.ts` |
| Análisis básico | `src/pages/dashboard/InsightsPage.tsx`, `supabase/functions/analyze-sentiment/` |
| Digest/informe | `src/components/reports/SmartReportGenerator.tsx`, `supabase/functions/generate-smart-report/` |

**Fusionar en la captura única:** `SocialMediaSearch.tsx`, `GoogleNewsSearch.tsx`, `src/pages/dashboard/Search.tsx` (Buscador), la captura rápida de `DashboardHomePage.tsx`, `ManualUrlIngestCard.tsx`, `AutoSaveConfigPanel.tsx`.

**Posponer hasta que la captura sea fiable:** pulir `SemanticaPage.tsx`, `ComparativaPage.tsx`, `InfluenciadoresPage.tsx`.

**Eliminar (código muerto verificado):** `PanoramaPage.tsx`, `TendenciasPage.tsx`, `AlertasPage.tsx`, `ProjectSpecBuilder.tsx` y `src/components/project-spec/*`, `src/components/workflow/WorkflowProgressBar.tsx`, `WorkflowStatusLanding.tsx`.

**Métricas de calidad que deben existir:** regularidad (días con captura nueva; alerta si una corrida devuelve 0), cobertura (contra el estándar de oro del cliente), relevancia (útiles vs ruido: vacantes, fichas de ticker, redirecciones de Google, coincidencias solo por vocero), fecha fiable (% con `published_at` real), puntualidad (hora del digest vs acordada). Referencias: `docs/APIFY_ACTORS_AUDIT.md`, `docs/CAPTURE_IMPROVEMENT_ROADMAP.md`.

### 5.2 Benchmark

Hoy: `ClientDetail.tsx` tiene 9 pestañas (Ranking, Insights, Evolución, Tendencias, Contenido, Narrativas, Reportes, IA, Configuración).

| Pestaña hoy | Propuesta | Código |
|---|---|---|
| Configuración / importar Excel | **Primer paso** (y estado vacío) | `src/components/clients/FKExcelImporter.tsx`, `UnclassifiedProfilesDialog.tsx` |
| Ranking | Conservar | `src/components/rankings/RankingTable.tsx`, `RankingChart.tsx` |
| Insights | Fusionar en Ranking | `RankingInsightsPanel.tsx` |
| Evolución | Conservar | `src/components/clients/ClientEvolutionTab.tsx` |
| Tendencias | Fusionar en Evolución | `TrendsTab.tsx` |
| Contenido | Conservar | `TopContentTab.tsx`, `DailyTopPostsPanel.tsx` |
| Narrativas | **Sacar** de Benchmark | `NarrativesAnalysisPanel.tsx` |
| Reportes | Conservar, una plantilla comparativa | `PerformanceReportGenerator.tsx`, `supabase/functions/generate-performance-report/` |
| IA | Posponer (ayuda transversal) | `RankingAIChat.tsx`, `supabase/functions/ranking-ai-chat/` |

Además: `src/pages/dashboard/RankingsPage.tsx` (la ruta ya redirige) y `RankingsList.tsx`/`RankingDetail.tsx` duplican Clientes → deprecar con `rankings` y `fk_profiles.ranking_id`.

Métricas: clasificación completa, cobertura de redes y periodo, frescura de la importación, consistencia de periodo y set.

### 5.3 Netnografía (fase final)

Código en Radar (`v_8e99`): ingesta y validación de URLs `src/lib/platforms.ts`; extracción `src/lib/apify.server.ts`; análisis por etapas `src/lib/analysis-processor.server.ts`; progreso `src/lib/extraction-progress.ts`; presentación `src/routes/presentacion.$studyId.tsx`; metodología `src/components/kimedia/Methodology.tsx`; cron `src/routes/api/public/jobs/process-analyses.ts`, `x-rechecks.ts`.

Conservar: ingesta, extracción con progreso, análisis por etapas, informe/presentación, metodología legible. **Fusionar** con Wizr: `src/components/fuentes/CommentsAnalysisTab.tsx` (duplicado). **Posponer:** Señales Virales como sección, packs para redes.

Métricas: cobertura de comentarios, % clasificado, trazabilidad de citas, tiempo de URL a informe.

---

## 6. Capa de entregables

| Entregable | Sale de | Sustituye | Condición |
|---|---|---|---|
| Digest | Listening curado + plantilla por tipo de uso | Brief manual en chat/presentación | Métricas de listening medidas en el proyecto |
| Informe periódico | Listening + benchmark | Reportes hechos a mano | Fechas fiables |
| Portal en vivo | Mismos datos que el digest | Portales Lovable por cliente (lentos) | Carga rápida; mismo universo que el digest |
| Alertas | Umbrales de listening | Vigilancia manual | Reglas por proyecto y canal acordado |
| Estudio | Netnografía | Presentaciones manuales | Fase 4 |
| Insumo a parrilla (Notion) | Hallazgos validados | — | Después; decisión abierta |

**Especificación del digest (propuesta, genérica):** horario estable; cubre una ventana configurable; agrupado por tema; cada ítem con medio, soporte (web/impreso/radio/TV), titular, extracto con la cita y URL canónica (nunca una redirección de Google ni un livestream); réplicas de agencia agrupadas bajo el titular del cable; material propio y notas de contexto aparte.

---

## 7. Hoja de ruta como épicas y tickets

> Dependencia estricta: no empezar la épica N+1 sin cumplir los criterios de aceptación de la N (salvo E0).

### E0. Higiene de UI (paralelo, bajo riesgo)
- **E0-1** Un nombre por pantalla (menú = título = ruta). *AC:* ningún título difiere de su etiqueta de menú.
- **E0-2** Estado activo del menú correcto. *AC:* un solo ítem activo por ruta; Inicio no queda resaltado en otras páginas.
- **E0-3** Estado vacío único con CTA. *AC:* todas las páginas que requieren proyecto usan `NoProjectState.tsx` o su sucesor.
- **E0-4** Borrar código muerto de §5.1/§5.2. *AC:* build verde; ninguna ruta rota.

### E1. Núcleo y listening fiable (base)
- **E1-1** `projects.client_id` + `use_case` + `project_components`. *Dep:* decisión 4 (§8). *AC:* todo proyecto tiene cliente; la UI filtra por cliente.
- **E1-2** `ingested_at` inmutable + `published_at` poblado desde los actores. *AC:* reimportar no cambia `ingested_at`; ≥ el % acordado de menciones nuevas con `published_at`.
- **E1-3** Tabla `terms` con exclusiones y regla «marca requerida». *AC:* una mención por vocero sin marca no cuenta (si la regla está activa).
- **E1-4** Fuentes explícitas (`sources`, `project_sources`) con medios prioritarios y cuentas. *Dep:* decisión 2 (impreso/radio/TV).
- **E1-5** Filtro de ruido en captura (vacantes, fichas, redirecciones, agregadores) y URL canónica. *AC:* 0 URLs `google.com/url` en menciones nuevas.
- **E1-6** Alerta de corrida en cero y salud por plataforma. *AC:* una corrida programada con 0 altas genera aviso.
- **E1-7** `quality_snapshots` diario + tablero de calidad por proyecto. *Dep:* decisión 1 (estándar de cobertura). *AC:* el tablero muestra regularidad, relevancia, fecha fiable y, si hay estándar, cobertura.
- **Criterio de salida E1:** en pilotos de **al menos tres tipos de uso distintos** (no solo Actinver), regularidad cercana al calendario del servicio y cobertura medida en aumento durante un periodo acordado.

### E2. Entregables de listening
- **E2-1** Modelo `deliverables` / `deliverable_runs`.
- **E2-2** Plantilla de digest (§6) con ventana y horario configurables. *AC:* sale a la hora acordada N días seguidos sin rearmado manual.
- **E2-3** Alertas conectadas a canal acordado.
- **E2-4** Portal del cliente desde Wizr (o alimentar Lovable). *Dep:* decisión 3. *AC:* mismo universo que el digest; carga en el tiempo acordado.

### E3. Benchmark esencial
- **E3-1** Importar Excel FK como primer paso; clasificación obligatoria. *Dep:* decisión 6.
- **E3-2** Reducir `ClientDetail.tsx` a Ranking, Evolución, Contenido, Reportes (§5.2).
- **E3-3** Anclar `fk_profiles` a `entities`; deprecar `rankings`.
- **E3-4** Indicador de frescura. *AC:* un comparativo no se genera con perfiles sin clasificar; la fecha de última importación es visible.

### E4. Netnografía integrada (último)
- **E4-1** Migrar tablas de Radar a la base de Wizr con `studies.project_id`.
- **E4-2** Abrir un estudio desde una mención o alerta.
- **E4-3** Informe/presentación dentro de Wizr con citas trazables.
- **E4-4** Decidir Señales Virales. *Dep:* decisión 7.

---

## 8. Decisiones abiertas que bloquean trabajo

| # | Pregunta (para Jesús) | Bloquea |
|---|---|---|
| 1 | ¿El estándar de cobertura es por cliente o hay un piso de plataforma? | E1-7, criterio de salida E1 |
| 2 | ¿Impreso, radio y TV entran en todos los servicios o solo donde ya se reportan a mano? | E1-4, plantilla de digest |
| 3 | ¿El portal se unifica en Wizr o se sigue publicando en Lovable alimentado por Wizr? | E2-4 |
| 4 | ¿Un proyecto puede encender los tres componentes, o son proyectos distintos bajo el mismo cliente? | E1-1, rutas §4.2 |
| 5 | ¿Quién opera Wizr día a día: KiMedia, el cliente o ambos con vistas distintas? | Permisos, bandeja, portal |
| 6 | ¿Fanpage Karma sigue por Excel o se busca conexión directa? | E3-1 |
| 7 | ¿Señales Virales se pospone, se vuelve «temas emergentes» o se retira? | E4-4 |
| 8 | ¿La parrilla de Notion se alimenta en estas fases o después? | Fuera de E1–E4 por ahora |

---

## 9. Salvaguardas para el agente

- Trata cada épica como **propuesta**; pide confirmación antes de crear migraciones o borrar código.
- No modeles nada específico de Actinver (ventana 08:30, FORO, Tema Actinver, voceros). Hazlo **configurable por proyecto**.
- No optimices el volumen bruto de menciones; optimiza las métricas de calidad.
- No integres netnografía al menú principal antes de E4.
- Cambios de esquema en Radar: vía Lovable (ver su `AGENTS.md`).
- Verifica rutas y tablas contra el código vigente de producción antes de tocar algo: los zips pueden ir por detrás.

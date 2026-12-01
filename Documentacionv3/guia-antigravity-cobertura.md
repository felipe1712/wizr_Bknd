
Documento de contexto, en español, para una persona o un agente de [Antigravity](https://antigravity.google/) (el IDE agéntico de Google) que vaya a tocar Wizr y no tiene el hilo previo. Es autocontenido: se puede pegar entero como contexto. **No implementa nada.** La evaluación ya está hecha; este texto solo explica el documento, el método, las hipótesis y el trabajo propuesto.

- Página de resultados: [Cobertura de menciones Actinver: manual vs bot vs Wizr](https://cursor.com/canvas/store-ddc9bd36-9b7c-416a-aba6-fe6a09603ce5/4e3fb22b-9d47-44e3-9393-7a77834c575a) (canvas `4e3fb22b-9d47-44e3-9393-7a77834c575a`).
- Fecha de la evaluación: 25 de noviembre de 2026. Las horas se reportan en **America/Mexico_City (UTC−6)**, abreviado CDMX.
- Cliente de la prueba: Actinver. Wizr es una plataforma **multicliente**; lo que aquí se pide como producto (un brief diario fiable) vale para cualquier cliente, no solo para este.

**Reglas para quien use esta guía en Antigravity**

1. Trátala como especificación y diagnóstico, no como permiso para desplegar cambios.
2. No modifiques la base del bot en `/home/box/actinver-menciones/` ni datos de producción de Wizr.
3. Si implementas algo, hazlo en una rama o entorno de desarrollo, y mide de nuevo contra los estándares de oro que se describen abajo.
4. Cita solo rutas de código que hayas verificado en tu copia. Las rutas de la sección 7 se comprobaron en el snapshot `/workspace/wizr-code/v_cb72/wizr-57eb2591-main` el 1 de diciembre de 2026.

---

## Índice

1. [Contexto: qué es Wizr y qué pinta Actinver](#1-contexto-qué-es-wizr-y-qué-pinta-actinver)
2. [Objetivo del documento de cobertura](#2-objetivo-del-documento-de-cobertura)
3. [Glosario](#3-glosario)
4. [Fuentes comparadas](#4-fuentes-comparadas)
5. [Método, paso a paso](#5-método-paso-a-paso)
6. [Cómo leer la página: tablas, gráficos y cifras](#6-cómo-leer-la-página-tablas-gráficos-y-cifras)
7. [Hipótesis de causa, mapeadas al código](#7-hipótesis-de-causa-mapeadas-al-código)
8. [Especificación de lo que Wizr debería generar](#8-especificaci%C3%B3n-de-lo-que-wizr-deber%C3%ADa-generar)
9. [Trabajo propuesto para Antigravity](#9-trabajo-propuesto-para-antigravity)
10. [Rutas, datasets y cómo reproducir](#10-rutas-datasets-y-cómo-reproducir)

---

## 1. Contexto: qué es Wizr y qué pinta Actinver

**Wizr** (wizr.mx) es la plataforma de *social listening* y análisis de conversación de **KiMedia**. No es un recorte de un solo cliente: un analista define entidades y palabras clave, captura menciones en redes y medios, las analiza (sentimiento, semántica, comparativa, influenciadores) y genera reportes. Además de listening tiene **benchmark / performance por cliente** y un módulo de **netnografía**.

Stack del producto principal (snapshot evaluado):

- Vite + TypeScript + React 18 + React Router 6
- Tailwind CSS v3 + shadcn/ui
- Backend y datos en **Supabase** (Postgres, edge functions, cron)
- Proyecto originado en **Lovable** (`README.md` genérico de Lovable; carpeta `.lovable/`)

Hay **tres bases de código** consolidadas en este workspace, de más nueva a más vieja:

| Snapshot | Ruta | Qué es |
|---|---|---|
| `v_cb72` | `/workspace/wizr-code/v_cb72/wizr-57eb2591-main` | **Wizr principal, el más nuevo.** Listening, reportes, benchmarking y el Buscador (`src/pages/dashboard/Search.tsx`). Es el código que hay que usar para las hipótesis de la sección 7. |
| `v_2954` | `/workspace/wizr-code/v_2954/wizr-57eb2591-main` | Versión anterior del mismo repo. Casi idéntica, sin Buscador. Aquí está el **export histórico JSON** de menciones del proyecto Actinver, que sirvió para recuperar `created_at` cuando el CSV en vivo no era fiable. |
| `v_8e99` | `/workspace/wizr-code/v_8e99/radar-de-conversaciones-main` | **Radar de conversaciones / KiMedia Listening Lab.** Herramienta satélite de netnografía (URLs → comentarios → análisis → PDF). Stack distinto (TanStack Start, Tailwind v4). Es el origen de la sección Netnografía de la app en vivo. |

**Actinver** es solo un caso de uso: un cliente financiero mexicano cuyo equipo ya produce, a mano, un monitoreo diario (redes en un Canva, prensa en un chat de WhatsApp llamado FORO-ACTINVER). El FORO es la reunión matutina donde se revisan esas menciones. Wizr debería, en principio, generar un entregable equivalente para Actinver y para el resto de clientes.

---

## 2. Objetivo del documento de cobertura

La página no es un rediseño de UI ni un plan de implementación ya ejecutado. Mide **si el listening de Wizr captura lo mismo que el estándar humano**, y lo compara también con un bot interno de «Resumen diario».

Preguntas que responde:

- En las ventanas del FORO, ¿cuántas menciones trae el manual, el bot y Wizr?
- ¿Cuánto del estándar (redes Canva + prensa del chat) aparece en Wizr? ¿Y en el bot?
- ¿Lo que Wizr sí trae es útil o es ruido (vacantes, fichas de ticker, redirecciones de Google)?
- ¿Wizr escucha todos los días o a trozos?
- ¿Las fechas de la interfaz y del export miden el día de la publicación o el día en que se guardó el registro?
- Si Wizr no llega, ¿dónde, en código y en configuración, es razonable buscar la causa?
- ¿Qué producto debería estar generando Wizr cada mañana, para cualquier cliente?

Todo es **evaluación**. Nada de lo recomendado se implementó en Wizr ni se escribió en la base del bot.

---

## 3. Glosario

**Mención.** Una aparición de la marca (o de un alias acordado) en un medio o red: un tuit, un post, una nota, un corte de radio, un recorte impreso. En el estándar de prensa, cada réplica de un mismo cable en un medio distinto cuenta como mención, porque el equipo del cliente las lista una por una.

**Ventana FORO.** El recorte temporal del digest matutino, en hora de la Ciudad de México:

- **Martes a viernes:** las 24 horas que terminan a las 08:30 del día del reporte. Es decir, del día anterior a las 08:30 hasta el día del reporte a las 08:30.
- **Lunes:** desde el viernes anterior a las 08:30 hasta el lunes a las 08:00 (cubre el fin de semana).

Los diez cortes usados en la página son los días de reporte de los que había PDF Canva: 30 oct; 2, 4, 6, 9, 11, 13, 18, 20 y 23 nov 2026.

**Tema Actinver.** El mensaje diario de prensa en el chat de WhatsApp FORO-ACTINVER (casi siempre entre 07:50 y 08:35). Lo redacta sobre todo Cristian Pacheco. Es el **estándar de oro de prensa**. Lleva fecha, a veces la etiqueta «cobertura de fin de semana», bloques temáticos y, por cada mención, medio, soporte, titular, extracto y URL.

**Tema de interés.** Otro formato del mismo chat, a menudo marcado «Sin mención de Actinver». Es contexto de sector, no recorte de la marca. **No se cuenta** como mención de Actinver.

**Análisis de menciones en el entorno digital.** Los mensajes de `@caudillomx` (Jesús) en el mismo chat. Son el digest de **redes**, equivalente a los PDF Canva. No se vuelven a contar como prensa.

**Réplicas de cable (o «Diversos medios»).** Un mismo despacho de agencia (p. ej. el cierre de la BMV citado por Enrique Covarrubias) publicado en muchos portales. En el Tema, el titular vive bajo `*Diversos medios*` y cada medio hijo solo aporta su URL. El equipo las lista todas; el bot a veces guarda «1 narrativa + N réplicas».

**Soporte.** Cómo salió la pieza: web, impreso, impreso y web, radio, TV, podcast, o sin URL. El chat cubre impreso y radio (a menudo con un PDF o una liga de audio). Wizr y el bot, en la práctica, casi solo ven web.

**Cobertura %.** De las menciones del estándar de oro en un periodo, qué proporción aparece en el bot o en Wizr. Es un *recall*, no una precisión. «El bot cubre el 23%» quiere decir que encontró 23 de cada 100 piezas del chat, no que el 23% de lo que el bot guarda sea correcto.

**Relevancia (en la evaluación de Wizr).** Clasificación hecha sobre el export, no el `relevance_score` de la base:

- *Relevante:* nombra Actinver (o Bursanet) y no cae en una clase de ruido.
- *Débil:* nombra Actinver, pero es vacante, ficha de ticker, tienda de apps, redirección de Google o agregador poco útil.
- *Ruido:* ni siquiera nombra la marca (por ejemplo, solo un vocero, o un falso positivo).

**Oportunidad / puntualidad (*timeliness*).** Si la pieza llega el mismo día de reporte que el estándar (el Tema o el PDF). Un hallazgo tres días tarde no sirve al FORO de las 08:30.

**Fecha de publicación vs fecha de reimportación (o de ingesta).**

- `published_at`: cuándo se publicó la nota o el post.
- `created_at`: cuándo Wizr insertó la fila en Supabase.
- En el CSV exportado, la columna `Fecha` es `published_at || created_at` (si no hay publicación, se usa la ingesta). Tras una reimportación masiva el 24 nov 2026 a las 16:17 CDMX, 3,009 de 3,013 filas quedaron con esa hora en `Fecha`, y el filtro «26 oct–25 nov» de la interfaz las coló casi todas. **No uses `Fecha` como día de la mención** sin comprobar `published_at`.

---

## 4. Fuentes comparadas

### 4.1 PDF manuales de redes (Canva)

- Qué son: el entregable visual de redes que el equipo lleva al FORO. Diez archivos `Actinver_ResumenDiarioDDMMYY.pdf`.
- Periodo: reportes del 30 oct al 23 nov 2026 (los diez cortes).
- Volumen oficial (títulos de diapositiva, no el recuento OCR): **283 menciones de redes, 0 de prensa**. Desglose: LinkedIn 120, X 91, Facebook 35, YouTube 22, TikTok 9, Instagram 3, Reddit 3.
- Campos recuperados (allá donde se pudo): plataforma, autor, texto, a veces URL, fecha de reporte, página.
- Dónde están: `/workspace/wizr-ux/actinver-manual/pdfs/`, tabla en `mentions.csv`, síntesis en `summary.md` y `live_comparison.json`.
- Caveats: los PDF son casi imágenes. Del 30 oct al 6 nov la transcripción es usable (156 filas de alta calidad en el conjunto). Del 9 al 23 nov hay **128 filas de OCR incompleto**; el total 283 sí está cerrado, pero el cruce autor por autor de esas fechas es más débil. El Canva **no incluye prensa**.

### 4.2 Chat de WhatsApp FORO-ACTINVER (estándar de oro de prensa)

- Qué es: export `_chat.txt` del grupo. El oro es el *Tema Actinver* diario.
- Periodo de los Temas: **22 oct 2024 – 25 nov 2026** (el grupo se creó el 10 abr 2024; el export cierra el 25 nov a las 16:29 CDMX).
- Volumen: **545 Temas**, **10,338 menciones** extraídas (9,655 con URL, 93%; 5,324 son réplicas de cable). Impreso 376, radio 190, TV 40, impreso y web 440. En el solape con el bot, el chat salió **52 de 54 días hábiles**.
- Campos en `/workspace/wizr-ux/actinver-prensa/mentions.csv`: `mention_id`, `report_date`, `posted_at`, `poster`, `section`, `outlet`, `outlet_type`, `medium`, `headline`, `excerpt`, `url`, `is_replica`, `weekend_coverage`, `source`.
- Quién lo publica: Cristian Pacheco (503 Temas), Jorge Francomarquez (25), Lilay Alcocer (11), Nancy Varela (6).
- Caveats: no se cuentan los análisis digitales de `@caudillomx` ni los *Tema de interés* sin Actinver. El export omite 58 PDF de recortes; casi todos ya estaban descritos en el texto (se añadieron 8). El parseo hereda el titular del bloque «Diversos medios» a cada réplica.

### 4.3 Bot «Actinver - Resumen diario»

- Qué es: una base interna de menciones *útiles* que el bot ya venía armando para el mismo FORO. No es Wizr.
- Ruta (solo lectura): `/home/box/actinver-menciones/menciones.csv` y `menciones.sqlite`. Hay una copia de trabajo en `/workspace/wizr-ux/actinver-manual/bot-menciones-readonly.csv`. **No escribir en el original.**
- Periodo: `analysis_date` del 11 sep al 25 nov 2026. 1,618 menciones útiles en total; **566 de medios**, 1,052 de redes.
- En las 10 ventanas: 296 (199 redes + 97 medios).
- Campos: `mention_id`, `analysis_date` (día de reporte), `channel`, `source_name`, `author`, `title_or_excerpt`, `url`, `published_at`, `sentiment`, `narrative`, `is_useful`.
- Caveats: solo guarda lo que considera útil. Un cable EFE puede ser una narrativa con varias réplicas. Hay un día hábil sin medios (8 oct). Tras el 6 nov, la prensa del bot se consideró provisional en notas previas. TikTok/IG no son diarios; Reddit estuvo bloqueado gran parte de noviembre.

### 4.4 Export en vivo de Wizr

- Qué es: CSV descargado el 25 nov 2026 desde el proyecto «Actinver - Monitoreo Diario» en wizr.mx. Lo genera `MentionsHubTab` con el nombre `menciones_YYYY-MM-DD.csv`.
- Archivo: `/home/box/Downloads/menciones_2026-11-25.csv` (utf-8-sig). La página decía 3,013 menciones; el fichero tiene más líneas de texto por campos multilínea. El parseo correcto (`csv.DictReader`) da **1 cabecera + 3,013 filas**.
- Columnas: Título, Descripción, URL, Plataforma, Autor, Username, Sentimiento, Fecha, Keywords, Likes, Comentarios, Shares, Vistas, Engagement Total, Entidad.
- Cifras de la interfaz (25 nov): 3,472 históricas (Redes 1,668, Medios 1,804), última mención 24 nov 16:17, 0 en las últimas 24 h, proyecto «creado» el 24 nov 2026. El `proyecto.json` del export viejo data la alta del 26 ene 2026: lo del 24 nov encaja con una recreación o un reimport masivo.
- La columna `Fecha` es `published_at || created_at`. 3,009 filas tienen `Fecha` el 24 nov 16:17 CDMX (un intervalo de un segundo). Solo 68 filas traían `published_at`. La fecha de ingesta original, cruzada por URL con el JSON de `v_2954`, muestra **94 altas reales del 26 oct al 25 nov** y 2,919 anteriores al 26 oct.
- En esas 94 del «mes real», solo 22 se clasificaron como relevantes (23%); 71 eran débiles (56 de ellas `google.com`).
- Plataformas en el CSV (aprox.): medios-like ~1,792–1,840 (según si se cuentan dominios como `x.com` mal etiquetados); IG 439, FB 256, TT 233, LI 94, YT 83, Reddit 68, X 25, Threads 23. El volumen de Instagram y TikTok es casi todo histórico, no de este mes.
- Caveats: no filtres por `Fecha` para medir un mes de listening. El módulo Analizar estaba trabado en la UI (errores en consola; 109 filas «sin analizar»). Para la regularidad diaria se usó `created_at` del export histórico, no `Fecha`.

---

## 5. Método, paso a paso

### 5.1 Ventanas y periodos

Se reportan tres recortes, siempre en CDMX:

1. **Las 10 ventanas FORO** (30 oct–23 nov 2026), alineadas por *día de reporte* (`report_date` del chat, `analysis_date` del bot, títulos del PDF). Wizr, en redes, se contó además por `created_at` *dentro* de cada ventana, porque no hay `published_at` fiable.
2. **Solape con el bot:** 11 sep–25 nov 2026.
3. **Recorte del export:** 26 oct–25 nov 2026, usando ingesta real, no `Fecha`.

Para Wizr también se buscó la pieza **en todo el corpus** («alguna vez»), no solo en la ventana, precisamente porque las fechas están rotas.

### 5.2 Normalización de URL

Reglas usadas en `/workspace/wizr-ux/actinver-prensa/parse_and_compare.py` (`norm_url`):

1. Recortar puntuación final y espacios.
2. Forzar `https`.
3. Host en minúsculas, sin `www.`.
4. Si el host es `google.com` (o `google.com.mx`) y hay un parámetro `q`/`url`/`u` que es una HTTP URL, **seguir la redirección** y normalizar el destino.
5. Quitar la barra final del path y un sufijo `/amp`.
6. Tirar parámetros de tracking (`utm_*`, `fbclid`, `gclid`, `ocid`, `outputType`, etc.).
7. **Conservar** parámetros que identifican la pieza (p. ej. `?p=364384` en elcomentario.ucol.mx, `?id=` en AXIS). No se puede borrar el query entero: eso colapsaría muchos artículos distintos en una sola URL.

### 5.3 Cascada de emparejamiento (prensa)

Para cada mención del chat, contra el bot o contra Wizr:

1. **URL normalizada.** Si coincide, es un *hit*. Aunque las fechas disten más de un día, se anota como `url_offdate` pero cuenta (sirve para el «alguna vez»).
2. Si no hay URL común: **titular + medio, en ±1 día** (día de reporte del chat vs `analysis_date` / `published_date` del bot, o `created_date` de Wizr). El medio se compara con alias (`Informador MX` = `El Informador`, etc.). La similitud del titular es un **Jaccard de tokens** (palabras de más de 2 caracteres, sin acentos). Umbral: **≥ 0.55**. Si el medio no coincide, solo se acepta con Jaccard ≥ 0.85.
3. Cada registro del bot o de Wizr se usa **una sola vez**.

El cruce de **redes** (PDF vs bot vs Wizr) fue análogo, pero el PDF rara vez trae URL: ahí se usó URL cuando existía, y si no, autor + texto + plataforma (Jaccard / `difflib` limitado al mismo canal). Por eso el solape PDF∩bot se calcula sobre las **156 filas Canva aprovechables**, no sobre las 283 oficiales.

El cruce es **conservador**: se queda corto, no largo. Un mismo artículo de El Economista con otro *slug* puede quedar fuera (pasó en el corte del 2 nov).

### 5.4 Pseudocódigo

```text
function norm_url(u):
    u = strip(u)
    host, path, query = parse(u)
    host = lowercase(host).remove_prefix("www.")
    if host in {google.com, google.com.mx} and query has dest starting with "http":
        return norm_url(dest)
    path = path.rstrip("/").remove_suffix("/amp")
    query = drop_tracking(query)          # conserva ?p= e ?id=
    return "https://" + host + path + optional(query)

function tokens(text):
    return set of words longer than 2 chars, lowercased, accents folded

function jaccard(a, b):
    return |a ∩ b| / |a ∪ b|   if both nonempty else 0

function match(gold_list, other_list):
    index other_list by norm_url
    used = {}
    pairs = []

    # 1) URL
    for g in gold_list:
        if g.url and exists unused o in index[g.url]:
            mark used, append pair(g, o, reason="url" or "url_offdate")
        else:
            pending ← g

    # 2) Fuzzy: mismo medio (o Jaccard ≥ 0.85) y ±1 día
    for g in pending:
        best, score = None, 0
        for o in unused other_list:
            if not within_one_day(g.report_date, o.dates):
                continue
            if not same_outlet(g, o) and jaccard(tokens(g.headline), tokens(o.title)) < 0.85:
                continue
            s = jaccard(tokens(g.headline), tokens(o.title))
            if s > score:
                best, score = o, s
        if best and score >= 0.55:
            mark used, append pair(g, best, reason="fuzzy")
    return pairs
```

Cobertura % = `|pairs| / |gold_list|`.

Relevancia de Wizr (censo del export, no una muestra): una fila es *débil* si la URL es vacante, ficha (`tradingview.com/symbols`, `bloomberg.com/quote`, MarketScreener…), tienda de apps o redirección de Google; *ruido* si el texto no nombra Actinver ni Bursanet; en otro caso, *relevante*.

---

## 6. Cómo leer la página: tablas, gráficos y cifras

La página está en español y se recorre de arriba a abajo. Abajo, qué significa cada bloque y qué número no hay que malinterpretar.

### Lo esencial (métricas de cabecera)

Cuatro cifras, pensadas sobre todo para **redes + el problema de fechas de Wizr**:

- **15 vs 283 vs 296.** En las 10 ventanas, Wizr *ingirió de verdad* 15 menciones (11 el 30 oct, 4 el fin de semana del 2 nov, 0 después). El Canva trae 283 redes. El bot, 296 (199 redes + 97 medios). Las 15 no son un mes de listening; son dos días.
- **8 de 10 ventanas sin Wizr.**
- **29 de 296:** aunque se busque en las 3,013 filas históricas, solo ~10% de lo que el bot tiene aparece en Wizr.
- **23% relevantes del mes real:** 22 de las 94 ingeridas del 26 oct al 25 nov. El 62% «relevante» del export completo está hinchado por redes viejas (ene–ago).

El recuadro amarillo avisa que el filtro 26 oct–25 nov **no midió ese mes**, porque `Fecha` se reescribió el 24 nov a las 16:17.

### La fecha de Wizr no mide el día de la mención

Tabla de por qué 3,013 ≠ un mes. Qué retener: 3,009 sellos del 24 nov; 94 ingestas reales en el mes; 2,919 ya existían antes del 26 oct; `published_at` solo en 68 filas.

### Volumen y solape por ventana (redes + bot)

Hay un interruptor **Volumen / Solape**.

- Volumen: PDF, bot redes, bot medios, bot total, Wizr ingerido en la ventana, Wizr relevantes. Totales: 283 / 199 / 97 / 296 / 15 / 11.
- Solape: intersecciones. En ventana, PDF∩Wizr = 0, bot∩Wizr = 1, las tres = 0. En todo el corpus: PDF∩Wizr = 2, bot∩Wizr = 29. PDF∩bot = 83 sobre 156 filas Canva aprovechables. En los cortes del 9–23 nov el PDF∩bot no debe leerse como el del 30 oct–6 nov (OCR débil).

### Por plataforma (gráfico de barras)

X, Facebook, Instagram, YouTube, TikTok, Reddit, LinkedIn, Medios, en las 10 ventanas. El hueco más claro es **X** (91 en el PDF, 84 en el bot, 1 de Wizr en ventana y 25 tuits en todo el export) y el hilo `#InversionesAM` (28 en el PDF transcrito, 47 en el bot, 1 en Wizr). El Canva no trae la columna de medios; esa prensa ahora se mide contra el chat (secciones siguientes).

### Regularidad diaria de Wizr (línea)

31 días, del 26 oct al 25 nov, por `created_at` en CDMX, no por `Fecha`. Altas solo el 28 (14), 29 (13) y 31 oct (4), el 13 nov (8, a las 15:00, ya fuera del corte de las 08:30 y sin relevantes) y el 24 nov (55, reimportación, 0 relevantes). **26 de 31 días en cero**, incluido el 25 nov.

### Qué se le escapa y qué ruido trae (pastel)

El pastel es de las **94** del mes real (22 / 71 / 1), no de las 3,013. La tabla mezcla huecos de redes (cuentas oficiales, `#InversionesAM`) con ruido típico (TradingView, OCC, Google) y, ya actualizada, la prensa medida contra el chat.

### Prensa: el estándar del chat

Quién escribe el Tema, cuántos hay, de cuándo a cuándo. Cifras ancla: 10,338 menciones, 545 Temas, 52/54 días hábiles en el solape con el bot. Los medios más frecuentes del chat (Yahoo Noticias, Swissinfo, Informador, El Comentario, XEU, Economista, Infobae…) incluyen muchas réplicas internacionales y regionales del cable, no solo las cabeceras nacionales.

### Cobertura de prensa: bot vs Wizr

Interruptor **10 ventanas / 11 sep–25 nov**.

En las 10 ventanas:

| Corte | Chat | Bot | Bot coincide | Cobertura bot | Wizr (todo el corpus) |
|---|---:|---:|---:|---:|---:|
| Total | 224 | 97 | 52 | **23%** | **0** |

El gráfico compara chat, bot total, bot que coincide y Wizr (esta última serie es una línea de ceros: es el resultado, no un error de dibujo).

Por tipo de medio, en esas ventanas: regional 40%, internacional 33%, financiero 21%, nacional 12%, otros 7%, impreso o radio 0%. Infobae 80%, Informador 73%, Forbes 86%; El Financiero 0/4, Excélsior 0/4, AXIS 0/8, radio Imagen Informativa 0. De las 120 menciones que no son réplica, el bot cubre 20 (17%). Cuando coincide, el **96% es el mismo día de reporte**. Lo extra del bot: sobre todo notas propias de Actinver Análisis (14 de unos 45 ítems).

Otros periodos:

- 26 oct–25 nov: chat 464, bot 125/464 (**26.9%**), Wizr 1/464 (**0.2%**).
- 11 sep–25 nov: chat 1,045, bot 292/1,045 (**27.9%**), Wizr 1/1,045 (**0.1%**). La única pieza: El Economista del 26 oct («Acciones y Reacciones / Actinver va por 1,500 mdp»), ingerida el 29 oct, **tres días tarde**.
- Todo el chat: **195 URLs** del estándar aparecen en el export de Wizr (2.0% de las ligas). Casi todas son de **enero a agosto de 2026**. Desde septiembre la coincidencia se cae. Wizr sí tiene dominios útiles (p. ej. 119 URLs de El Financiero), pero en el periodo reciente abundan livestreams («Sigue la señal») y notas viejas, no las del Tema del día. Swissinfo, ABC Color, Reforma o El Universal casi no existen en su acervo.

### Visión conjunta: redes y prensa

En las 10 ventanas el estándar combinado es **507** (283 redes + 224 prensa). El bot cubre una parte de cada lado (83/156 filas Canva aprovechables; 52/224 del chat) y no reemplaza ni el Canva ni el Tema. Wizr no cubre el estándar de prensa y casi no cubre el de redes.

### Lo que Wizr debería estar generando

Especificación de producto, genérica para cualquier cliente, calcada del Tema. Detalle en la sección 8 de esta guía.

### Diagnóstico, recomendaciones y límites

Hipótesis (sección 7), lista de propuestas (sección 9) y límites de OCR, parseo y cruce conservador. No son tareas ya hechas.

---

## 7. Hipótesis de causa, mapeadas al código

Todas son **hipótesis de evaluación**, comprobadas contra el snapshot `v_cb72`. No se cambió ningún archivo de Wizr. Si tu copia difiere, vuelve a verificar la línea.

Base: `/workspace/wizr-code/v_cb72/wizr-57eb2591-main`.

También son útiles, como lectura, no como código a parchear a ciegas:

- `docs/APIFY_ACTORS_AUDIT.md`
- `docs/CAPTURE_IMPROVEMENT_ROADMAP.md`

### 7.1 La UI y el export confunden publicación con ingesta

**Síntoma.** El recorte «26 oct–25 nov» devolvió casi todo el acervo porque `Fecha` era el sello del 24 nov 16:17.

**Dónde.** El export y el filtro de fechas usan `published_at || created_at`:

- `src/components/fuentes/MentionsHubTab.tsx` — filtro (~L230–231), ordenación (~L245–246), conteos (~L273–274), columna `Fecha` del CSV (~L347: `m.published_at || m.created_at`), nombre del archivo `menciones_yyyy-MM-dd.csv` (~L359).
- El esquema sí tiene los dos campos: `src/integrations/supabase/types.ts`, tabla `mentions` (`created_at`, `published_at` nullable).
- El Excel de reportes *sí* los separa («Fecha Creación» / «Fecha Publicación») en `src/lib/reports/excelGenerator.ts` (~L73–91). El CSV de Fuentes no.

**Por qué hay tan poco `published_at`.** El normalizador *sí* mapea fechas de los actores (`created_at`, `timestamp`, `postedAt`, etc.) a `publishedAt` en `supabase/functions/_shared/normalize.ts` (p. ej. L156, L197, L253, L332–351, L637: `published_at: result.publishedAt || null`). La búsqueda programada también intenta guardarlo (`scheduled-unified-search/index.ts` ~L190 y ~L182–190). Pero en el corpus vivo casi no quedó persistido (68 de 3,013). Hay funciones de remediación, no automáticas: `supabase/functions/backfill-mention-dates/index.ts` y `supabase/functions/enrich-social-dates/index.ts`.

### 7.2 Palabras clave demasiado anchas, y se guarda la bolsa entera

**Síntoma.** Fichas de fiduciario, vacantes, menciones que solo traen un vocero; 244 filas del export pegan la lista completa de keywords.

**Dónde.**

- Modelo de entidad: `entities.palabras_clave`, `aliases`, `platform_keywords` en `src/integrations/supabase/types.ts`; el formulario es `src/components/entities/EntityForm.tsx`.
- La query se arma uniendo *todas* las `palabras_clave` con `OR` (`buildSearchQuery` en `scheduled-unified-search/index.ts` ~L539–547). En el proyecto Actinver esa bolsa incluía la marca, `#Actinver`, Bursanet y cuatro voceros. `platform_keywords` estaba vacío, así que no había términos específicos por red.
- El filtro posterior `contentMatchesKeywords` (~L499–533) acepta **cualquier** término de esa bolsa (nombre, alias, palabras clave, platform_keywords) si aparece como palabra completa. Un hit por «Luis Hernández Rangel» basta.
- Al guardar, no se registra el término que matcheó, sino la lista completa: `matched_keywords: entity.palabras_clave || []` (~L188).

### 7.3 X casi no se captura (y hay dos actores distintos)

**Síntoma.** 25 tuits en 3,013 filas; 1 en las 10 ventanas; 1 `#InversionesAM`.

**Dónde.**

- La búsqueda **programada** usa `powerai/twitter-search-scraper`, query tipo `término1 OR término2`, `searchType: "Latest"`, `maxTweets: maxResults` (`scheduled-unified-search/index.ts` ~L602 y ~L622; documentado en `docs/APIFY_ACTORS_AUDIT.md`). Es un actor de pago.
- La búsqueda **manual** (`apify-scrape/index.ts` ~L107) usa **otro** actor: `apidojo/tweet-scraper`. `enrich-social-dates` también apunta a Apidojo. Una suscripción o un fallo en PowerAI no se ve en el flujo manual, y al revés.
- `apify-status/index.ts` (~L219 y ss.) *omite* el filtro post-hoc de keywords en Twitter, porque asume que el scraper ya busca por términos. Si el actor no corre o la query no trae Latest real, no hay una red de seguridad.
- Tope: `max_results_per_platform` por defecto **50** (`src/hooks/useSearchSchedule.ts` ~L96; `ScheduledSearchConfig.tsx` ~L75).

Hipótesis de trabajo (hay que confirmar en runtime, no solo en código): actor de pago inactivo o con cuota, query OR demasiado ruidosa o demasiado estrecha, o el tope de 50 se gasta en resultados poco útiles.

### 7.4 Noticias: fallback sin filtro temporal, Google y livestreams

**Síntoma.** En el mes real, 56 de 94 ingestas son `google.com`; El Financiero aparece sobre todo como «Sigue la señal» o notas viejas; 0 URLs del Tema en las 10 ventanas, pese a que Wizr *sí* llegó a compartir 195 URLs con el chat entre ene y ago 2026.

**Dónde.**

- `supabase/functions/firecrawl-search/index.ts` ~L34–71 (y el comentario en L34): el filtro temporal `tbs` de Firecrawl «a menudo devuelve 0 resultados», y entonces **reintenta sin filtro de fecha** (`tbsFallbackUsed = true`). El roadmap lo anota como «Fallback sin filtro temporal» (`docs/CAPTURE_IMPROVEMENT_ROADMAP.md`, tabla de plataformas).
- La rutina programada `searchNews` en `scheduled-unified-search/index.ts` (~L564–566) sí manda `tbs: "qdr:w"`, pero si Firecrawl falla devuelve `[]`; no hay alerta de «cero noticias nuevas».
- No hay lista de bloqueo para `google.com/url`, `google.com/goto`, livestreams, fichas ni vacantes a la hora de guardar.

La caída de coincidencia a partir de septiembre de 2026 hay que investigarla en runtime (cambios de actor, de proyecto, de recrawl, o el reimport del 24 nov mezclado con un listening que ya no trae piezas del día).

### 7.5 Tope, deduplicación y corridas en cero sin alerta

**Síntoma.** 26 de 31 días sin altas; `last_error` vacío; la programación figura cada 3 horas.

**Dónde.**

- Frecuencia `every_3_hours` y `last_error` en `src/hooks/useSearchSchedule.ts` y `project_search_schedules`.
- Tras una corrida **exitosa**, `updateScheduleAfterRun(..., null)` borra el error aunque se hayan guardado 0 menciones (`scheduled-unified-search/index.ts` ~L245–246 y ~L431–455). Solo se escribe `last_error` si hay excepción (~L262).
- Las alertas existentes son `sentiment_negative`, `mention_spike` y `keyword_match` (~L31 y ~L338+). No hay tipo «cero resultados» o «cero menciones nuevas».
- El upsert es `onConflict: "project_id,url"` con `ignoreDuplicates: true` (~L197–200). Está bien para no duplicar la misma URL; no avisa si el día se fue en blanco. Un reimport masivo (el sello del 24 nov) es otro camino de escritura, no esta rutina.

### 7.6 Analizar trabado

**Síntoma observado en la UI el 25 nov:** Analizar no terminaba de cargar y había errores en consola; 109 filas «sin analizar». El código de análisis está en `src/pages/dashboard/AnalisisPage.tsx` (y las páginas que monta: Insights, Semántica, Comparativa, Influenciadores) y en las functions `analyze-sentiment`, `analyze-semantics`, `analyze-narratives`, `summarize-mentions`. La causa exacta del cuelgue **no se aisló en este trabajo**; queda como incidente de producto, no como diagnóstico de línea.

### 7.7 Impreso y radio

El chat los cubre; bot y Wizr, en la práctica, no (0% en las 10 ventanas para impreso/radio del chat). Ya existe una puerta manual de URLs (`supabase/functions/ingest-manual-urls`, `ManualUrlIngestCard.tsx`), pensada para Facebook/Instagram/TikTok/X, no para recortes impresos ni audios de radio. No es un bug de un actor: es un hueco de producto.

---

## 8. Especificación de lo que Wizr debería generar

Esto es genérico: el mismo contrato para Actinver y para cualquier otro cliente. El modelo es el *Tema Actinver* del chat, no un CSV crudo de URLs.

### 8.1 Formato del brief diario

Un digest por proyecto, listo **antes de las 08:30 CDMX** (los lunes, cubriendo el fin de semana desde el viernes 08:30).

Cabecera: cliente, fecha de reporte, zona horaria, bandera de fin de semana, conteo total y desglose por soporte y por tipo de medio.

Cuerpo, agrupado por tema o narrativa (resultados, voceros, campaña, «otros»), no por una bolsa única de keywords. Por cada mención:

| Campo | Obligatorio | Notas |
|---|---|---|
| `outlet` | sí | Nombre canónico del medio o cuenta |
| `outlet_type` | sí | nacional / financiero / regional / internacional / red social / otro |
| `platform` | sí | x, linkedin, facebook, instagram, youtube, tiktok, reddit, web, etc. |
| `support` | sí | web, impreso, impreso_y_web, radio, tv, podcast |
| `headline` | sí | Titular del medio, no un título de ficha |
| `excerpt` | sí | Párrafo con la cita de la marca o el vocero |
| `canonical_url` | sí, si existe | URL del artículo o post, nunca un `google.com/url` |
| `published_at` | sí, si se conoce | Publicación, no ingesta |
| `ingested_at` | sí | Cuándo lo guardó Wizr |
| `authors` / `accounts` | según la red | p. ej. `@actinver` |
| `is_replica` | sí | Si es réplica de un cable, apuntar al `wire_id` |
| `wire_headline` | si aplica | Titular heredado del despacho |
| `relevance` | sí | relevante / débil / ruido, con motivo |
| `sentiment` | deseable | No bloquear el digest si falta |

Las réplicas de un mismo cable van **juntas**, cada una con su medio y su URL. No se deduplican hasta desaparecer, pero no se mezclan con tickers ni vacantes.

Material que debe ir **aparte**, no en el recorte de menciones del cliente: notas de contexto «sin mención de la marca», y contenido propio (p. ej. el blog de análisis del cliente).

Impreso y radio entran en el mismo brief (recorte o audio), aunque la captura sea asistida.

### 8.2 Boceto de modelo de datos

```text
Project
  id, name, timezone (default America/Mexico_City)
  digest_deadline (default 08:30 local)

Entity
  id, project_id, name
  brand_terms[]           # obligatorios para contar mención
  aliases[]
  spokesperson_terms[]    # no bastan por sí solos
  platform_keywords{}     # opcional, por red
  excluded_domains[]      # google.com/url, occ.com.mx, apps.apple.com, ...

Mention
  id, project_id, entity_id
  url                   # canónica, unique (project_id, url)
  canonical_url
  outlet, outlet_type, platform, support
  headline, excerpt, language
  published_at          # nunca reescribir con un backfill de ingesta
  ingested_at           # created_at actual, inmutable
  authors[], account_handles[]
  matched_terms[]       # solo los que realmente aparecieron
  is_replica, wire_id
  relevance, relevance_reason
  sentiment
  raw_metadata

Digest
  id, project_id, report_date, window_start, window_end
  generated_at, item_ids[]
  counts_by_platform, counts_by_support
  coverage_vs_gold      # cuando exista estándar
```

Regla de oro en API e interfaz: **nunca** mostrar un solo campo `Fecha` que sea `published_at || ingested_at` sin etiquetar.

### 8.3 Métricas de calidad y criterios de aceptación (propuesta)

Medirlos por proyecto y por ventana de digest, contra un estándar de oro cuando exista (chat, Canva, o un set etiquetado). Cifras de partida: las de la sección 6, no como meta, sino como línea base (prensa 0% Wizr / 23% bot en 10 ventanas; redes casi 0 en ventana).

Propuesta de umbrales, discutibles, pero testables:

| Métrica | Definición | Umbral propuesto |
|---|---|---|
| Cobertura de prensa | % de URLs (o de menciones sin URL, por titular+medio) del estándar que Wizr tiene a la hora del digest | ≥ 80% en la ventana, con puntualidad ≤ 24 h desde `published_at` o, si no hay, desde el día de reporte |
| Cobertura de redes | % de piezas del estándar social (cuentas oficiales + hilos acordados, p. ej. `#InversionesAM`) | ≥ 80% en la ventana |
| Regularidad | Días hábiles con al menos una corrida que persiste menciones *nuevas* antes de la hora del digest | ≥ 95% de los días hábiles del mes |
| Alerta de vacío | Corrida programada que termina en 0 nuevas, o 0 por plataforma crítica (X, noticias) | Alerta en < 15 min; `last_error` o un campo `last_run_saved` distinto de «éxito vacío» |
| Relevancia | % de ingeridas en la ventana que no son débil/ruido según las reglas de la sección 5 | ≥ 90% relevantes |
| Integridad de fechas | % de menciones con `published_at` lleno; el filtro y el CSV no caen en silencio a `created_at` | ≥ 95% con publicación; 0 recortes de UI que mezclen los dos campos sin etiqueta |
| Ruido de dominio | Google redirect, vacantes, fichas, app stores, livestreams de señal en vivo | 0 en el digest; si se guardan, van a cuarentena, no al brief |

Un criterio de no-regresión: las 195 URLs históricas que Wizr *sí* llegó a compartir con el chat no se pierden, y la cobertura de sep–nov 2026 no se queda en 1.

---

## 9. Trabajo propuesto para Antigravity

Todo lo que sigue son **propuestas**. No están implementadas, no hay tickets abiertos en este workspace, y no autorizan un deploy.

Cada ítem trae una prueba de aceptación mínima. Trabaja sobre `v_cb72` (o el repo vivo equivalente), en una rama, sin tocar `/home/box/actinver-menciones/`.

### P1. Separar `published_at` e `ingested_at` en UI, filtros y CSV

- Qué: en `MentionsHubTab.tsx`, dejar de usar `published_at || created_at` para filtrar, ordenar, pintar y exportar. Dos columnas. El recorte de fechas por defecto debe usar publicación y, si falta, *mostrarlo* como «sin fecha de publicación», no colarlo en el mes de ingesta.
- Aceptación: reimportar un lote con `created_at` de hoy y `published_at` de hace tres meses no debe aparecer en el recorte «últimos 30 días» ni rellenar `Fecha` del CSV con el sello de hoy. Un test de UI o de función pura sobre esa lógica basta.

### P2. Persistir `published_at` en la captura

- Qué: verificar que el mapeo de `normalize.ts` llega intacto al upsert; cubrir el hueco cuando el actor no trae fecha; automatizar o vigilar `backfill-mention-dates` y `enrich-social-dates`.
- Aceptación: de un run de prueba en X, Facebook y una noticia con fecha en metadatos, ≥ 95% de las filas nuevas tienen `published_at`. El campo no se reescribe en un reimport.

### P3. Reparar la captura de X

- Qué: unificar o documentar la divergencia `powerai/twitter-search-scraper` (programada) vs `apidojo/tweet-scraper` (manual); comprobar suscripción y cuotas; query Latest; cuentas oficiales y hashtags acordados con el cliente (`#InversionesAM` en Actinver, el equivalente en otros).
- Aceptación: en una ventana FORO de prueba, Wizr recupera ≥ 80% de los tuits del estándar (o de un set etiquetado de cuentas oficiales + hilo). El número deja de ser 1 contra 91.

### P4. Ajustar el contrato de keywords

- Qué: términos de marca obligatorios para contar mención; los voceros no bastan; `matched_keywords` guarda solo los términos que aparecieron, no la bolsa (`scheduled-unified-search/index.ts` ~L188 y `contentMatchesKeywords`).
- Aceptación: un texto que solo nombra a un vocero no se guarda como mención de marca; una nota de Actinver sí; el CSV no repite los cuatro voceros en filas donde no salen.

### P5. Limpiar la captura de noticias

- Qué: rechazar o cuarentenar `google.com/url`, vacantes, fichas de ticker, app stores y livestreams de señal; investigar el fallback sin `tbs` en `firecrawl-search/index.ts`; priorizar URL canónica de nacionales, financieros, regionales y réplicas del cable.
- Aceptación: en un recorte de 30 días, 0 redirecciones de Google en el digest; cobertura de las URLs del estándar de prensa ≥ 80%; no regresar a 0/224 como en las 10 ventanas de esta evaluación.

### P6. Alertar las corridas en cero

- Qué: `updateScheduleAfterRun` no debe tratar como éxito limpio un run con 0 menciones nuevas (sobre todo si una plataforma crítica vuelve vacía). Nuevo tipo de alerta o campo `last_run_saved_count`.
- Aceptación: un test de la function con un search que devuelve `[]` deja rastro visible (`last_error` o `last_run_saved_count = 0`) y dispara alerta. Un run con 10 altas nuevas no.

### P7. Brief diario como producto

- Qué: generar el digest de la sección 8 (campos, agrupación, réplicas, hora local del proyecto) para cualquier cliente, no un CSV sin estructura.
- Aceptación: a las 08:30 hora del proyecto, existe un digest del día con los campos obligatorios; los lunes incluyen el fin de semana; las réplicas van agrupadas; el material «sin mención de marca» no se mezcla.

### P8. Impreso y radio

- Qué: extensión del ingest manual (hoy pensado para redes) o un flujo de adjuntos, para que un recorte o un audio entren con `support` correcto.
- Aceptación: se puede dar de alta una mención sin URL web, con soporte `impreso` o `radio`, y aparece en el digest de esa ventana.

### P9. Destrabar Analizar (incidente aparte)

- Qué: reproducir el cuelgue, cubrir los errores de consola, y no bloquear el digest si el sentimiento aún no corre.
- Aceptación: la vista Analizar carga en un proyecto con ~3,000 menciones; las filas nuevas no se quedan en «sin analizar» de forma indefinida.

### P10. Harness de no-regresión contra el estándar de oro

- Qué: un script (se puede partir de `parse_and_compare.py`) que, en CI o en un job manual, mida cobertura, regularidad y relevancia contra `/workspace/wizr-ux/actinver-prensa/mentions.csv` y, cuando se pueda, contra el Canva.
- Aceptación: el job publica un % por ventana y falla si baja del umbral acordado o si `Fecha` vuelve a usarse como publicación.

---

## 10. Rutas, datasets y cómo reproducir

### Código

```text
/workspace/wizr-code/v_cb72/wizr-57eb2591-main     # Wizr principal (usar este)
/workspace/wizr-code/v_2954/wizr-57eb2591-main     # snapshot previo + data-export
/workspace/wizr-code/v_8e99/radar-de-conversaciones-main
```

Export histórico para recuperar `created_at`:

```text
/workspace/wizr-code/v_2954/wizr-57eb2591-main/data-export/actinver-monitoreo-diario/menciones.json
```

### Datos de la evaluación (no modificar el bot)

```text
# Estándar de redes
/workspace/wizr-ux/actinver-manual/pdfs/
/workspace/wizr-ux/actinver-manual/mentions.csv
/workspace/wizr-ux/actinver-manual/summary.md
/workspace/wizr-ux/actinver-manual/live_comparison.json
/workspace/wizr-ux/actinver-manual/_lib_mentions.py
/workspace/wizr-ux/actinver-manual/build_outputs.py

# Estándar de prensa
/workspace/wizr-ux/actinver-prensa/_chat.txt
/workspace/wizr-ux/actinver-prensa/mentions.csv
/workspace/wizr-ux/actinver-prensa/summary.md
/workspace/wizr-ux/actinver-prensa/press_comparison.json
/workspace/wizr-ux/actinver-prensa/parse_and_compare.py

# Wizr en vivo (CSV)
/home/box/Downloads/menciones_2026-11-25.csv

# Bot (SOLO LECTURA)
/home/box/actinver-menciones/menciones.csv
/home/box/actinver-menciones/menciones.sqlite
/workspace/wizr-ux/actinver-manual/bot-menciones-readonly.csv
```

### Cómo reproducir la comparación de prensa

Requisitos: Python 3, los cuatro inputs de arriba. Desde el workspace de la evaluación:

```bash
# No escribe en /home/box/actinver-menciones/
python3 /workspace/wizr-ux/actinver-prensa/parse_and_compare.py
```

Sale un resumen en stdout y reescribe `mentions.csv`, `summary.md` y `press_comparison.json` en la misma carpeta.

La comparación de redes (PDF vs bot vs Wizr) quedó congelada en `live_comparison.json`. Volver a armarla implica transcribir otra vez los PDF (poppler + Tesseract) y cruzar con el mismo CSV de Wizr y la copia de solo lectura del bot; no hay que lanzar un recrawling contra producción para «completar» Wizr.

### Cómo usar esto en Antigravity

1. Abre el repo de Wizr (idealmente el equivalente a `v_cb72`).
2. Pega esta guía como contexto, y si puedes, el enlace de la página de cobertura.
3. Trabaja por ítems de la sección 9, con pruebas de aceptación, en una rama.
4. Vuelve a medir cobertura con los CSV del estándar, no solo con el volumen bruto de `mentions` en Supabase.
5. No tomes `Fecha` del CSV actual como día de publicación hasta que P1 esté hecho.

---

## Apéndice: cifras rápidas para copiar

```text
Redes, 10 ventanas FORO (30 oct–23 nov 2026, CDMX)
  Canva (oficial): 283
  Bot:             199 redes + 97 medios = 296
  Wizr ingerido:   15 (11 el 30 oct, 4 el 2 nov, luego 0)
  PDF ∩ bot:       83 / 156 filas Canva aprovechables
  PDF ∩ Wizr:      0 en ventana, 2 en todo el corpus
  Bot ∩ Wizr:      1 en ventana, 29 / 296 en todo el corpus
  #InversionesAM:  PDF 28, bot 47, Wizr 1
  X:               PDF 91, bot 84, Wizr 1 en ventana / 25 en el export

Prensa, estándar = chat Tema Actinver
  Histórico chat:  22 oct 2024 – 25 nov 2026, 545 temas, 10,338 menciones
  10 ventanas:     chat 224, bot 52/224 (23%), Wizr 0
  26 oct–25 nov:   chat 464, bot 125/464 (26.9%), Wizr 1/464 (0.2%)
  11 sep–25 nov:   chat 1,045, bot 292/1,045 (27.9%), Wizr 1/1,045
  Histórico URLs:  195 coincidencias chat ∩ Wizr, casi todas ene–ago 2026
  Regularidad chat (solape bot): 52 / 54 días hábiles
  Regularidad Wizr (26 oct–25 nov, created_at): 5 / 31 días con altas

Wizr export 25 nov 2026
  3,013 filas; Fecha = published_at || created_at
  3,009 Fecha = 24 nov 2026 16:17 CDMX (reimport)
  94 ingeridas de verdad el 26 oct–25 nov; 22 relevantes (23%)
  published_at presente en 68 filas
```

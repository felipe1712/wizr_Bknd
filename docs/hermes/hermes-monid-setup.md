# Guía rápida: Configurar Hermes Agent + Monid como Copiloto de Wizr

Esta guía conecta **Hermes Agent** (Nous Research) con **Monid** (`https://monid.ai/`) para operar como copiloto de KiMedia sobre la API autenticada de **Wizr v3**.

## 1. Usuario de servicio para Hermes en Wizr
> **Nota importante:** actualmente `GET /api/projects` filtra por el `user_id` dueño del proyecto. Para que el copiloto vea los proyectos existentes, inicia sesión con la cuenta dueña de los proyectos (o crea una cuenta dedicada y asígnale los proyectos que va a monitorear):

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "hermes-copilot@kimedia.local",
    "password": "CAMBIA_ESTA_CONTRASEÑA_SEGURA",
    "full_name": "Hermes Copiloto Wizr"
  }'
```

## 2. Instalar Hermes Agent (en el servidor o máquina de operaciones)
Sigue la instalación oficial de Hermes Agent (Python / CLI):
- Repositorio / docs: `hermes-agent.ai`
- Configura tu proveedor LLM y canales de aviso (por ejemplo Telegram o Slack para el equipo de KiMedia).

## 3. Conectar Monid (`https://monid.ai/`)
1. Crea una cuenta en `https://monid.ai/` y carga saldo prepago con un **límite máximo de gasto** (para evitar consumo accidental en bucles).
2. Agrega el servidor MCP de Monid o instala su skill oficial (`https://monid.ai/SKILL.md`) dentro del directorio de skills de Hermes (`~/.hermes/skills/monid/SKILL.md`).

## 4. Instalar la Skill de Wizr en Hermes
Copia el archivo [wizr-copilot-SKILL.md](./wizr-copilot-SKILL.md) a:
```bash
mkdir -p ~/.hermes/skills/wizr-copilot
cp /var/www/wizr/docs/hermes/wizr-copilot-SKILL.md ~/.hermes/skills/wizr-copilot/SKILL.md
```

Configura las variables en el entorno de Hermes (`~/.hermes/.env`):
```env
WIZR_API_URL=http://localhost:3001/api
WIZR_COPILOT_EMAIL=hermes-copilot@kimedia.local
WIZR_COPILOT_PASSWORD=CAMBIA_ESTA_CONTRASEÑA_SEGURA
```

## 5. Programar chequeo matutino (ejemplo 07:45 CDMX)
En Hermes, crea un trabajo programado (cron) de lunes a viernes a las `07:45 America/Mexico_City` con el prompt:

> *"Usa la skill `wizr-copilot` para auditar la salud de captura (`quality`) de todos los proyectos activos. Si alguno tuvo corrida en 0 o le faltan fechas `published_at`, intenta rescatarlo (usando `backfill-mention-dates` o búsqueda de respaldo con Monid) e ingresa los hallazgos por `/api/functions/ingest-manual-clipping`. Al final genera un resumen ejecutivo para el equipo antes del corte de las 08:30."*

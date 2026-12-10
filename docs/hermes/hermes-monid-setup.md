# Guía completa de implementación: Hermes + Monid en `ag.wizr.mx` (Aislado)

Esta guía implementa **Hermes Agent** + **Monid** (`https://monid.ai/`) como copiloto operativo de **Wizr v3**, expuesto en **`https://ag.wizr.mx`** y **aislado** del resto de proyectos del servidor (como `scrapalapa`).

---

## 1. Endurecer permisos del host compartido (Prerrequisito)
Antes de levantar cualquier agente en un servidor compartido, verifica que ningún servicio externo pueda leer otros proyectos o `.env`:

```bash
# Asegurar que los .env solo sean legibles por su dueño
chmod 600 /var/www/wizr/.env /var/www/wizr/backend/.env
chmod 600 /var/www/scrapalapa/.env 2>/dev/null || true

# Asegurar que las carpetas de proyectos no tengan lectura pública ("others")
chmod 750 /var/www/wizr /var/www/scrapalapa 2>/dev/null || true
```

---

## 2. Crear directorio aislado `/opt/hermes-wizr`
Nunca instales Hermes dentro de `/var/www`. Usa una ruta dedicada:

```bash
sudo mkdir -p /opt/hermes-wizr/data/skills/wizr-copilot
sudo mkdir -p /opt/hermes-wizr/data/skills/monid
sudo chown -R 1000:1000 /opt/hermes-wizr/data
```

Copia la skill de Wizr y el `docker-compose`:
```bash
sudo cp /var/www/wizr/docs/hermes/wizr-copilot-SKILL.md /opt/hermes-wizr/data/skills/wizr-copilot/SKILL.md
sudo cp /var/www/wizr/docs/hermes/docker-compose.hermes.yml /opt/hermes-wizr/docker-compose.yml
```

Descarga la skill oficial de Monid (`https://monid.ai/SKILL.md`):
```bash
sudo curl -fsSL https://monid.ai/SKILL.md -o /opt/hermes-wizr/data/skills/monid/SKILL.md
```

---

## 3. Variables de entorno del Copiloto (`/opt/hermes-wizr/.env.hermes`)
> **Nota:** `GET /api/projects` filtra por el `user_id` dueño del proyecto. Usa la cuenta dueña de los proyectos (o asígnalos a esta cuenta).

```bash
sudo tee /opt/hermes-wizr/.env.hermes > /dev/null << 'EOF'
WIZR_API_URL=https://wizr.mx/api
WIZR_COPILOT_EMAIL=tu-usuario-operador@kimedia.mx
WIZR_COPILOT_PASSWORD=CAMBIA_ESTA_CONTRASEÑA

# Monid (con límite de gasto configurado en https://monid.ai)
MONID_API_KEY=CAMBIA_ESTA_LLAVE_MONID

# Modelo LLM para Hermes
OPENAI_API_KEY=CAMBIA_SI_APLICA
EOF

sudo chmod 600 /opt/hermes-wizr/.env.hermes
```

---

## 4. Levantar el contenedor aislado
```bash
cd /opt/hermes-wizr
sudo docker compose up -d
```

### Verificar aislamiento del contenedor
Confirma que el contenedor **no** puede ver `scrapalapa`, `/var/www/wizr` ni PostgreSQL local:
```bash
docker exec wizr-hermes-copilot ls /var/www 2>&1
# Esperado: No such file or directory
```

---

## 5. Exponer `https://ag.wizr.mx` con Nginx + Basic Auth + SSL
1. **DNS:** Crea un registro `A` en tu proveedor DNS apuntando `ag.wizr.mx` a la IP pública del servidor.
2. **Contraseña perimetral:**
   ```bash
   sudo apt-get install -y apache2-utils
   sudo htpasswd -c /etc/nginx/.htpasswd-hermes kimedia
   ```
3. **Configurar Nginx:**
   ```bash
   sudo cp /var/www/wizr/docs/hermes/nginx-ag.wizr.mx.conf /etc/nginx/sites-available/ag.wizr.mx
   sudo ln -s /etc/nginx/sites-available/ag.wizr.mx /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. **Emitir certificado SSL:**
   ```bash
   sudo certbot --nginx -d ag.wizr.mx
   ```

---

## 6. Programar rutina matutina (07:45 CDMX)
Desde la interfaz web en `https://ag.wizr.mx` (o CLI dentro de `wizr-hermes-copilot`), crea un cron de lunes a viernes a las `07:45 America/Mexico_City`:

> *"Usa la skill `wizr-copilot` para auditar la salud de captura (`GET /api/projects/:id/quality`) de todos los proyectos activos. Si alguno tuvo corrida en 0 o le faltan fechas `published_at`, intenta rescatarlo (usando `backfill-mention-dates` o búsqueda de respaldo con Monid) e ingresa los hallazgos válidos vía `POST /api/functions/ingest-manual-clipping`. Al final genera un resumen ejecutivo para el equipo antes del corte de las 08:30."*

# Wizr — Inteligencia Estratégica (v3)

Plataforma multicliente de **Listening**, **Benchmark** y **Netnografía** sobre un núcleo unificado (`Cliente → Proyecto → Entidades / Términos / Fuentes → Datos → Análisis → Entregables`).

## Arquitectura

- **Frontend:** Vite + React 18 + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query (`src/`).
- **Backend:** Express 5 + Prisma + PostgreSQL (`backend/`).
- **Rutas públicas dedicadas:** `/api/public/*` (reportes compartidos `/r/:token`, solicitudes de acceso y digest del portal `/portal/:slug`).
- **Rutas protegidas:** `/api/projects`, `/api/netnography`, `/api/db/:table`, `/api/functions/:functionName` requieren JWT (`Authorization: Bearer <token>`).

## Variables de entorno

1. Copia `.env.example` a `.env` en la raíz del proyecto para el frontend (`VITE_API_URL`).
2. Configura `backend/.env` con `DATABASE_URL`, `JWT_SECRET` (obligatorio en producción), `CORS_ORIGINS`, y las llaves de conectores (`FIRECRAWL_API_KEY`, `APIFY_API_TOKEN`, `YOUTUBE_API_KEY`, `GEMINI_API_KEY`).

## Desarrollo y Despliegue

```bash
# 1. Backend
cd backend
npm install
npx prisma db push
npx prisma generate
npm run build

# 2. Frontend
cd ..
npm install
npm run test
npm run build
```

import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import prisma from '../config/prisma';
import { generateProjectDigest } from '../lib/deliverables/digest.service';

// GET /api/projects
export const getProjects = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'No autorizado.' });
    }

    const projects = await prisma.project.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' }
    });

    return res.status(200).json(projects);
  } catch (error: any) {
    console.error('Error al obtener proyectos:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

// GET /api/projects/:id
export const getProjectById = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) return res.status(401).json({ error: 'No autorizado.' });

    const project = await prisma.project.findFirst({
      where: { id: String(id), user_id: userId }
    });

    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado.' });

    return res.status(200).json(project);
  } catch (error: any) {
    console.error('Error al obtener proyecto:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

// POST /api/projects
export const createProject = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'No autorizado.' });

    const {
      nombre,
      descripcion,
      tipo,
      use_case,
      timezone,
      digest_deadline,
      client_id,
      components,
      objetivo,
      audiencia,
      sensibilidad,
      alcance_temporal,
      alcance_geografico
    } = req.body;

    const validComponents = Array.isArray(components)
      ? components.filter((c: string) => ['listening', 'benchmark', 'netnography'].includes(c))
      : ['listening'];

    const newProject = await prisma.project.create({
      data: {
        user_id: userId,
        client_id: client_id || null,
        nombre,
        descripcion,
        tipo,
        use_case: use_case || null,
        timezone: timezone || 'America/Mexico_City',
        digest_deadline: digest_deadline || '08:30',
        objetivo,
        audiencia,
        sensibilidad,
        alcance_temporal,
        alcance_geografico: alcance_geografico || [],
        components: {
          create: validComponents.map((component: string) => ({
            component,
            enabled: true,
          })),
        },
      },
      include: { components: true },
    });

    return res.status(201).json(newProject);
  } catch (error: any) {
    console.error('Error al crear proyecto:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

// PATCH /api/projects/:id
export const updateProject = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) return res.status(401).json({ error: 'No autorizado.' });

    const existingProject = await prisma.project.findFirst({
      where: { id: String(id), user_id: userId }
    });

    if (!existingProject) return res.status(404).json({ error: 'Proyecto no encontrado.' });

    const allowedFields = [
      'nombre',
      'descripcion',
      'tipo',
      'use_case',
      'timezone',
      'digest_deadline',
      'client_id',
      'objetivo',
      'audiencia',
      'sensibilidad',
      'alcance_temporal',
      'alcance_geografico',
      'contexto_estrategico',
      'activo',
    ] as const;

    const safeData: Record<string, any> = {};
    for (const key of allowedFields) {
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) {
        safeData[key] = req.body[key];
      }
    }

    const updatedProject = await prisma.project.update({
      where: { id: String(id) },
      data: safeData
    });

    return res.status(200).json(updatedProject);
  } catch (error: any) {
    console.error('Error al actualizar proyecto:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

// DELETE /api/projects/:id
export const deleteProject = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) return res.status(401).json({ error: 'No autorizado.' });

    const existingProject = await prisma.project.findFirst({
      where: { id: String(id), user_id: userId }
    });

    if (!existingProject) return res.status(404).json({ error: 'Proyecto no encontrado.' });

    await prisma.project.delete({
      where: { id: String(id) }
    });

    return res.status(200).json({ success: true, message: 'Proyecto eliminado exitosamente.' });
  } catch (error: any) {
    console.error('Error al eliminar proyecto:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

export const getProjectQuality = async (req: AuthRequest, res: Response) => {
  try {
    const projectId = String(req.params.id || '');
    const [totalMentions, withPublishedAt, unanalyzed, relevantCount, weakCount, noiseCount, schedule, snapshots] =
      await Promise.all([
        prisma.mention.count({ where: { project_id: projectId, is_archived: false } }),
        prisma.mention.count({ where: { project_id: projectId, is_archived: false, published_at: { not: null } } }),
        prisma.mention.count({ where: { project_id: projectId, is_archived: false, sentiment: null } }),
        prisma.mention.count({ where: { project_id: projectId, is_archived: false, relevance_status: 'relevante' } }),
        prisma.mention.count({ where: { project_id: projectId, is_archived: false, relevance_status: 'debil' } }),
        prisma.mention.count({ where: { project_id: projectId, is_archived: false, relevance_status: 'ruido' } }),
        prisma.projectSearchSchedule.findUnique({ where: { project_id: projectId } }),
        prisma.qualitySnapshot.findMany({
          where: { project_id: projectId },
          orderBy: { day: 'desc' },
          take: 14,
        }),
      ]);

    const publishedAtPct = totalMentions > 0 ? Math.round((withPublishedAt / totalMentions) * 100) : 0;
    const classifiedTotal = relevantCount + weakCount + noiseCount;
    const relevantPct = classifiedTotal > 0 ? Math.round((relevantCount / classifiedTotal) * 100) : null;

    return res.json({
      projectId,
      summary: {
        totalMentions,
        withPublishedAt,
        publishedAtPct,
        unanalyzed,
        relevantCount,
        weakCount,
        noiseCount,
        relevantPct,
      },
      schedule: schedule
        ? {
            is_enabled: schedule.is_enabled,
            frequency: schedule.frequency,
            last_run_at: schedule.last_run_at,
            last_run_saved_count: schedule.last_run_saved_count,
            last_error: schedule.last_error,
          }
        : null,
      snapshots,
    });
  } catch (error: any) {
    console.error('Error al obtener calidad del proyecto:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

export const createProjectDigest = async (req: AuthRequest, res: Response) => {
  try {
    const projectId = String(req.params.id || '');
    const { periodStart, periodEnd } = req.body || {};
    const result = await generateProjectDigest(projectId, {
      ...(periodStart && periodEnd
        ? { periodStart: new Date(periodStart), periodEnd: new Date(periodEnd) }
        : {}),
    });
    return res.status(201).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error al generar digest:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

export const getProjectDeliverables = async (req: AuthRequest, res: Response) => {
  try {
    const projectId = String(req.params.id || '');
    const deliverables = await prisma.deliverable.findMany({
      where: { project_id: projectId },
      include: {
        runs: {
          orderBy: { period_end: 'desc' },
          take: 10,
        },
      },
      orderBy: { created_at: 'desc' },
    });
    return res.json({ deliverables });
  } catch (error: any) {
    console.error('Error al obtener entregables:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

export const getProjectMonidConfig = async (req: AuthRequest, res: Response) => {
  try {
    const projectId = String(req.params.id || '');
    const comp = await prisma.projectComponent.findUnique({
      where: { project_id_component: { project_id: projectId, component: 'listening' } },
    });
    const monidEndpoints = ((comp?.config as any)?.monidEndpoints || {}) as {
      news?: string;
      twitter?: string;
      social?: string;
    };
    return res.json({ monidEndpoints, hasServerKey: Boolean(process.env.MONID_API_KEY) });
  } catch (error: any) {
    console.error('Error al obtener config Monid:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

export const saveProjectMonidConfig = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const projectId = String(req.params.id || '');
    if (!userId) return res.status(401).json({ error: 'No autorizado.' });

    const existingProject = await prisma.project.findFirst({
      where: { id: projectId, user_id: userId },
      select: { id: true },
    });
    if (!existingProject) return res.status(404).json({ error: 'Proyecto no encontrado.' });

    const { news, twitter, social } = req.body || {};
    const existingComp = await prisma.projectComponent.findUnique({
      where: { project_id_component: { project_id: projectId, component: 'listening' } },
    });
    const prevConfig = (existingComp?.config && typeof existingComp.config === 'object' ? existingComp.config : {}) as Record<string, any>;
    const nextConfig = {
      ...prevConfig,
      monidEndpoints: {
        news: typeof news === 'string' ? news.trim() : '',
        twitter: typeof twitter === 'string' ? twitter.trim() : '',
        social: typeof social === 'string' ? social.trim() : '',
      },
    };

    await prisma.projectComponent.upsert({
      where: { project_id_component: { project_id: projectId, component: 'listening' } },
      create: { project_id: projectId, component: 'listening', enabled: true, config: nextConfig },
      update: { config: nextConfig },
    });

    return res.json({ success: true, monidEndpoints: nextConfig.monidEndpoints });
  } catch (error: any) {
    console.error('Error al guardar config Monid:', error);
    return res.status(500).json({ error: 'Error del servidor.', details: error.message });
  }
};

import { Request, Response } from "express";
import prisma from "../config/prisma";

/**
 * GET /api/public/reports/:token
 * Public shared report lookup by token (replaces unauthenticated /api/db/shared_reports access).
 */
export const getPublicReportByToken = async (req: Request, res: Response) => {
  try {
    const token = String(req.params.token || "").trim();
    if (!token) {
      return res.status(400).json({ error: "Token requerido." });
    }

    const report = await prisma.sharedReport.findFirst({
      where: {
        public_token: token,
        is_revoked: false,
      },
    });

    if (!report) {
      return res.status(404).json({ error: "Reporte no encontrado." });
    }

    if (report.expires_at && new Date(report.expires_at) < new Date()) {
      return res.status(410).json({ error: "Reporte expirado." });
    }

    await prisma.sharedReport.update({
      where: { id: report.id },
      data: { view_count: { increment: 1 } },
    });

    return res.json(report);
  } catch (error: any) {
    console.error("Error al obtener reporte público:", error);
    return res.status(500).json({ error: "Error del servidor." });
  }
};

/**
 * POST /api/public/access-requests
 * Public access request submission with strict field allowlist.
 */
export const createPublicAccessRequest = async (req: Request, res: Response) => {
  try {
    const { email, full_name, reason } = req.body || {};
    if (!email || !full_name) {
      return res.status(400).json({ error: "email y full_name son requeridos." });
    }

    const created = await prisma.accessRequest.create({
      data: {
        email: String(email).trim().toLowerCase(),
        full_name: String(full_name).trim(),
        reason: reason ? String(reason).trim() : null,
        status: "pending",
      },
    });

    return res.status(201).json({ success: true, id: created.id });
  } catch (error: any) {
    console.error("Error al crear solicitud de acceso:", error);
    return res.status(500).json({ error: "Error del servidor." });
  }
};

/**
 * GET /api/public/portal/:clientId/digest
 * Returns the latest ready DeliverableRun (kind = "digest") across the client's projects,
 * unifying the Executive Portal with the curated daily Digest.
 */
export const getClientPortalDigest = async (req: Request, res: Response) => {
  try {
    const clientId = String(req.params.clientId || "").trim();
    if (!clientId) {
      return res.status(400).json({ error: "clientId requerido." });
    }

    const latestRun = await prisma.deliverableRun.findFirst({
      where: {
        status: "ready",
        deliverable: {
          kind: "digest",
          is_active: true,
          project: {
            client_id: clientId,
          },
        },
      },
      orderBy: { period_end: "desc" },
      include: {
        deliverable: {
          select: {
            id: true,
            name: true,
            project: { select: { id: true, nombre: true } },
          },
        },
      },
    });

    return res.json({ digestRun: latestRun || null });
  } catch (error: any) {
    console.error("Error al obtener digest del portal:", error);
    return res.status(500).json({ error: "Error del servidor." });
  }
};

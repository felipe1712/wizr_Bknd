import { Router } from "express";
import {
  getPublicReportByToken,
  createPublicAccessRequest,
  getClientPortalDigest,
} from "../controllers/public.controller";

const router = Router();

router.get("/reports/:token", getPublicReportByToken);
router.post("/access-requests", createPublicAccessRequest);
router.get("/portal/:clientId/digest", getClientPortalDigest);

export default router;

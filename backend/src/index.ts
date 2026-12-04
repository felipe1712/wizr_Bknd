import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import authRoutes from "./routes/auth.routes";
import projectsRoutes from "./routes/projects.routes";
import netnographyRoutes from "./routes/netnography.routes";
import publicRoutes from "./routes/public.routes";
import { authenticate } from "./middlewares/auth.middleware";
import { getAllowedCorsOrigins } from "./config/env";
import {
  handleTableQuery,
  handleRpc,
  handleStorageUpload,
  handleStorageRemove,
  handleStorageSignedUrl,
  handleStorageGetFile,
} from "./controllers/db.controller";
import { invokeFunction } from "./controllers/functions.controller";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const allowedOrigins = getAllowedCorsOrigins();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== "production") {
        callback(null, true);
      } else {
        callback(new Error("Origin not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// 1. Public & Auth, Projects, Netnography REST routes
app.use("/api/public", publicRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectsRoutes);
app.use("/api/netnography", netnographyRoutes);

// 2. Universal Database Query Adapter, RPC & Storage (Protected with JWT)
app.post("/api/db/:table", authenticate, handleTableQuery);
app.post("/api/rpc/:fnName", authenticate, handleRpc);
app.post("/api/storage/:bucket/upload", authenticate, handleStorageUpload);
app.post("/api/storage/:bucket/remove", authenticate, handleStorageRemove);
app.post("/api/storage/:bucket/signed-url", authenticate, handleStorageSignedUrl);
app.get("/api/storage/:bucket/file/:filePath", handleStorageGetFile);

// 3. Native Connectors & AI Functions (Protected with JWT)
app.post("/api/functions/:functionName", authenticate, invokeFunction);

// Direct aliases for Firecrawl client compatibility (Protected with JWT)
app.post("/api/firecrawl/search", authenticate, (req, res) => {
  (req.params as Record<string, string>).functionName = "firecrawl-search";
  return invokeFunction(req, res);
});
app.post("/api/firecrawl/scrape", authenticate, (req, res) => {
  (req.params as Record<string, string>).functionName = "firecrawl-scrape";
  return invokeFunction(req, res);
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", message: "Wizr & KiMedia Portal Unified API is running" });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

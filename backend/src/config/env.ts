import crypto from "crypto";

let ephemeralDevSecret: string | null = null;

/**
 * Returns JWT_SECRET from environment.
 * Fails fast in production if missing; never falls back to a hardcoded static string.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error("CRITICAL: JWT_SECRET environment variable must be set in production.");
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
    console.warn("[auth] JWT_SECRET not set in .env; generated ephemeral dev secret for this process.");
  }
  return ephemeralDevSecret;
}

export function getAllowedCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS?.trim();
  if (raw) {
    return raw
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
  }
  return ["http://localhost:5173", "http://localhost:8080", "http://localhost:3000"];
}

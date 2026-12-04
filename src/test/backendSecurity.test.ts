import { describe, it, expect } from "vitest";
import { authenticate } from "../../backend/src/middlewares/auth.middleware";
import { getJwtSecret } from "../../backend/src/config/env";
import { handleTableQuery } from "../../backend/src/controllers/db.controller";

describe("Backend Security & Immutability (Bloque A/B)", () => {
  it("rejects unauthenticated requests with 401", () => {
    const req: any = { headers: {} };
    let statusCode = 0;
    let body: any = null;
    const res: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(data: any) {
        body = data;
        return this;
      },
    };
    let nextCalled = false;
    authenticate(req, res, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(statusCode).toBe(401);
    expect(body?.error).toBeTruthy();
  });

  it("never falls back to the old static JWT secret", () => {
    const prev = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    const secret = getJwtSecret();
    expect(secret).not.toBe("super-secret-wizr-key-2026");
    expect(secret.length).toBeGreaterThanOrEqual(32);
    if (prev !== undefined) process.env.JWT_SECRET = prev;
  });

  it("blocks access to sensitive tables (users, client_portal_credentials) in /api/db/:table", async () => {
    for (const table of ["users", "client_portal_credentials"]) {
      const req: any = { params: { table }, body: { operation: "select" } };
      let statusCode = 0;
      const res: any = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json() {
          return this;
        },
      };
      await handleTableQuery(req, res);
      expect(statusCode).toBe(400);
    }
  });
});

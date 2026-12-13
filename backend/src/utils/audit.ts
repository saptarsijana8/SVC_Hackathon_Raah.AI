import type { Request } from "express";
import { prisma } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";

export async function audit(req: Request | null, actorId: string | null, action: string, resourceType: string, resourceId?: string, metadata?: Prisma.InputJsonValue) {
  await prisma.auditLog.create({
    data: { actorId, action, resourceType, resourceId, metadata, ip: req?.ip ?? null },
  });
}

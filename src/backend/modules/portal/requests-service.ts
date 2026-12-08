import "server-only";

import { Types } from "mongoose";
import { listPortalRequests } from "@/backend/modules/documents/service";
import * as requestsRepository from "@/backend/modules/requests/repository";
import { listCurrentPortals } from "./service";

export async function getPortalOverview() {
  const current = await listCurrentPortals();
  if (!current.authenticated) return current;
  return {
    ...current,
    portals: await Promise.all(
      current.portals.map(async (portal) => ({
        ...portal,
        requests: await listPortalRequests(portal.organizationId, portal.subcontractorId),
      })),
    ),
  };
}

export async function resolvePortalUpload(requestId: string) {
  const current = await listCurrentPortals();
  if (!current.authenticated)
    return { allowed: false as const, reason: "unauthenticated" as const };
  if (Types.ObjectId.isValid(requestId)) {
    for (const { organizationId, subcontractorId } of current.portals) {
      const request = await requestsRepository.findSubcontractorRequest(
        organizationId,
        subcontractorId,
        requestId,
      );
      if (request)
        return {
          allowed: true as const,
          source: { organizationId, subcontractorId, requestId, userId: current.userId },
        };
    }
  }
  return { allowed: false as const, reason: "not_found" as const };
}

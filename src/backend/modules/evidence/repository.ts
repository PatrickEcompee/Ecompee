import "server-only";

import { EvidenceMetadata } from "./model";

export const findEvidenceMetadata = (filter: Record<string, unknown>) =>
  EvidenceMetadata.find(filter).sort({ updatedAt: -1 }).limit(200).lean().exec();

export const createEvidenceMetadataRecord = (values: Record<string, unknown>) =>
  EvidenceMetadata.create(values);

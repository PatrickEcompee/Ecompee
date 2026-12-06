import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const dbName = `ecompee_eco14_${Date.now()}`;

const hash = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
const dayMs = 24 * 60 * 60 * 1000;
const reviewer = new Types.ObjectId();

type Workspace = {
  organizationId: Types.ObjectId;
  subcontractorId: Types.ObjectId;
  requestId: Types.ObjectId;
  itemId: Types.ObjectId;
  requirementId: Types.ObjectId;
  token: string;
};

const workspaceA = makeWorkspace();
const workspaceB = makeWorkspace();

function makeWorkspace(): Workspace {
  return {
    organizationId: new Types.ObjectId(),
    subcontractorId: new Types.ObjectId(),
    requestId: new Types.ObjectId(),
    itemId: new Types.ObjectId(),
    requirementId: new Types.ObjectId(),
    token: randomBytes(32).toString("base64url"),
  };
}

function documentFor(workspace: Workspace, values: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    organizationId: workspace.organizationId,
    requestId: workspace.requestId,
    requestItemId: workspace.itemId,
    ownerType: "company",
    subcontractorId: workspace.subcontractorId,
    requirementId: workspace.requirementId,
    requirementName: "Public Liability Insurance",
    fileName: "insurance.pdf",
    contentType: "application/pdf",
    size: 1024,
    status: "awaiting_review",
    scanStatus: "clean",
    uploadedAt: new Date(),
    noExpiry: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...values,
  };
}

function requestFor(workspace: Workspace) {
  return {
    _id: workspace.requestId,
    organizationId: workspace.organizationId,
    subcontractorId: workspace.subcontractorId,
    items: [
      {
        _id: workspace.itemId,
        requirementId: workspace.requirementId,
        requirementName: "Public Liability Insurance",
        custom: false,
      },
    ],
    recipientEmail: "uploads@example.test",
    status: "sent",
    tokenHash: hash(workspace.token),
    expiresAt: new Date(Date.now() + 7 * dayMs),
    createdBy: reviewer,
    updatedBy: reviewer,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const waitingA = documentFor(workspaceA);
const waitingB = documentFor(workspaceB, { fileName: "other-company.pdf" });
const infectedA = documentFor(workspaceA, {
  scanStatus: "infected",
  fileName: "infected.pdf",
  requestId: new Types.ObjectId(),
});
const stillUploadingA = documentFor(workspaceA, { status: "uploading", fileName: "partial.pdf" });
const rejectedA = documentFor(workspaceA, {
  status: "rejected",
  fileName: "blurry.pdf",
  rejectionReason: "The scan is blurry.",
  uploadedAt: new Date(Date.now() - dayMs),
});

describe.skipIf(!mongoUri)("tenant isolation against a real database", () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri!, { dbName, serverSelectionTimeoutMS: 10_000 });
    const db = mongoose.connection.db!;
    await db
      .collection("documentrequests")
      .insertMany([requestFor(workspaceA), requestFor(workspaceB)]);
    await db
      .collection("evidencedocuments")
      .insertMany([waitingA, waitingB, infectedA, stillUploadingA, rejectedA]);
  });

  afterAll(async () => {
    if (mongoose.connection.db && dbName.startsWith("ecompee_eco14_"))
      await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  it("opens a link on its own request only", async () => {
    const requests = await import("@/backend/modules/requests/repository");
    const found = await requests.findDocumentRequestByTokenHash(hash(workspaceA.token));
    expect(found?.organizationId.toString()).toBe(workspaceA.organizationId.toString());
    expect(found?._id.toString()).toBe(workspaceA.requestId.toString());
    expect(await requests.findDocumentRequestByTokenHash(hash("not-a-real-link"))).toBeNull();
  });

  it("lists a link's documents inside its own workspace only", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const own = await documents.findRequestItemDocuments(
      workspaceA.organizationId.toString(),
      workspaceA.requestId.toString(),
    );
    const names = own.map((document) => document.fileName).sort();
    expect(names).toEqual(["blurry.pdf", "insurance.pdf"]);

    const crossed = await documents.findRequestItemDocuments(
      workspaceB.organizationId.toString(),
      workspaceA.requestId.toString(),
    );
    expect(crossed).toEqual([]);
  });

  it("refuses downloads from another workspace, infected files and unfinished uploads", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const own = (document: { _id: Types.ObjectId }) =>
      documents.findDownloadableDocument(
        workspaceA.organizationId.toString(),
        document._id.toString(),
      );

    expect((await own(waitingA))?.fileName).toBe("insurance.pdf");
    expect(
      await documents.findDownloadableDocument(
        workspaceB.organizationId.toString(),
        waitingA._id.toString(),
      ),
    ).toBeNull();
    expect(await own(infectedA)).toBeNull();
    expect(await own(stillUploadingA)).toBeNull();
  });

  it("keeps each workspace's review queue and document detail separate", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const queueA = await documents.findReviewableDocuments(workspaceA.organizationId.toString());
    const queueB = await documents.findReviewableDocuments(workspaceB.organizationId.toString());

    expect(queueA.map((document) => document._id.toString()).sort()).toEqual(
      [waitingA._id, infectedA._id, rejectedA._id].map(String).sort(),
    );
    expect(queueB.map((document) => document._id.toString())).toEqual([waitingB._id.toString()]);
    expect(
      await documents.findReviewableDocument(
        workspaceB.organizationId.toString(),
        waitingA._id.toString(),
      ),
    ).toBeNull();
  });

  it("only lets a workspace decide on its own documents, and only once", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const decision = { status: "accepted", expiryDate: "2030-01-01", reviewedBy: reviewer };
    const event = {
      action: "accepted",
      actorId: reviewer,
      at: new Date(),
      expiryDate: "2030-01-01",
    };

    const fromOtherWorkspace = await documents.recordReviewDecision(
      workspaceB.organizationId.toString(),
      waitingA._id.toString(),
      decision,
      event,
    );
    expect(fromOtherWorkspace).toBeNull();
    const untouched = await mongoose.connection
      .db!.collection("evidencedocuments")
      .findOne({ _id: waitingA._id });
    expect(untouched?.status).toBe("awaiting_review");
    expect(untouched?.reviewHistory ?? []).toHaveLength(0);

    const accepted = await documents.recordReviewDecision(
      workspaceA.organizationId.toString(),
      waitingA._id.toString(),
      decision,
      event,
    );
    expect(accepted?.status).toBe("accepted");
    expect(accepted?.reviewHistory).toHaveLength(1);

    const again = await documents.recordReviewDecision(
      workspaceA.organizationId.toString(),
      waitingA._id.toString(),
      decision,
      event,
    );
    expect(again).toBeNull();
  });

  it("shows a rejection with its reason and lets the item be uploaded again", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const organizationId = workspaceA.organizationId.toString();
    const requestId = workspaceA.requestId.toString();

    const submitted = await documents.findSubmittedItemIds(organizationId, requestId);
    expect(submitted.map(String)).toEqual([workspaceA.itemId.toString()]);

    await mongoose.connection
      .db!.collection("evidencedocuments")
      .updateOne(
        { _id: waitingA._id },
        { $set: { status: "rejected", rejectionReason: "Wrong year." } },
      );
    expect(await documents.findSubmittedItemIds(organizationId, requestId)).toEqual([]);

    const latest = await documents.findRequestItemDocuments(organizationId, requestId);
    expect(latest.every((document) => document.status === "rejected")).toBe(true);
    expect(latest.map((document) => document.rejectionReason)).toContain("Wrong year.");

    await documents.createEvidenceDocumentRecord(
      documentFor(workspaceA, {
        fileName: "replacement.pdf",
        uploadedAt: new Date(Date.now() + 1000),
      }),
    );
    const afterReplacement = await documents.findRequestItemDocuments(organizationId, requestId);
    expect(afterReplacement[0]).toMatchObject({
      fileName: "replacement.pdf",
      status: "awaiting_review",
    });
    expect(await documents.findSubmittedItemIds(organizationId, requestId)).toHaveLength(1);
  });

  it("refuses to revoke another workspace's request", async () => {
    const requests = await import("@/backend/modules/requests/repository");
    const refused = await requests.revokeDocumentRequestRecord(
      workspaceB.organizationId.toString(),
      workspaceA.requestId.toString(),
      reviewer.toString(),
    );
    expect(refused).toBeNull();
    const stored = await mongoose.connection
      .db!.collection("documentrequests")
      .findOne({ _id: workspaceA.requestId });
    expect(stored?.status).toBe("sent");

    const revoked = await requests.revokeDocumentRequestRecord(
      workspaceA.organizationId.toString(),
      workspaceA.requestId.toString(),
      reviewer.toString(),
    );
    expect(revoked?.status).toBe("revoked");
  });

  it("never selects non-expiring or unaccepted documents for reminders", async () => {
    const reminders = await import("@/backend/modules/reminders/repository");
    const db = mongoose.connection.db!;
    const expiring = documentFor(workspaceA, {
      status: "accepted",
      expiryDate: "2031-06-15",
      fileName: "expiring.pdf",
    });
    const doesNotExpire = documentFor(workspaceA, {
      status: "accepted",
      noExpiry: true,
      expiryDate: "",
      fileName: "no-expiry.pdf",
    });
    const notAccepted = documentFor(workspaceA, {
      status: "awaiting_review",
      expiryDate: "2031-06-16",
      fileName: "waiting.pdf",
    });
    await db.collection("evidencedocuments").insertMany([expiring, doesNotExpire, notAccepted]);

    const selected = await reminders.findAcceptedDocumentsExpiringBetween(
      "2031-06-01",
      "2031-06-30",
    );
    expect(selected.map((document) => document._id.toString())).toEqual([expiring._id.toString()]);
  });

  it("keeps review decisions in the dashboard to the signed-in workspace", async () => {
    const documents = await import("@/backend/modules/documents/repository");
    const since = new Date(Date.now() - 30 * dayMs);
    const inA = await documents.findDecisionsSince(workspaceA.organizationId.toString(), since);
    const inB = await documents.findDecisionsSince(workspaceB.organizationId.toString(), since);
    expect(inA.length).toBeGreaterThan(0);
    expect(
      inA.every(
        (document) => document.organizationId?.toString() !== workspaceB.organizationId.toString(),
      ),
    ).toBe(true);
    expect(inB).toEqual([]);
  });
});

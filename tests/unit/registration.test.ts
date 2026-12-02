import { createHmac } from "node:crypto";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connectDatabase: vi.fn(),
  getServerEnv: vi.fn(),
  pendingFindOneAndUpdate: vi.fn(),
  pendingFindById: vi.fn(),
  pendingUpdateOne: vi.fn(),
  pendingDeleteOne: vi.fn(),
  pendingCollectionUpdateOne: vi.fn(),
  pendingCollectionFindOne: vi.fn(),
  userUpdateOne: vi.fn(),
  userExists: vi.fn(),
  organizationUpdateOne: vi.fn(),
  organizationExists: vi.fn(),
  membershipUpdateOne: vi.fn(),
  membershipExists: vi.fn(),
}));

vi.mock("@/backend/database/mongoose", () => ({
  connectDatabase: mocks.connectDatabase,
}));
vi.mock("@/config/env", () => ({
  getServerEnv: mocks.getServerEnv,
}));
vi.mock("@/backend/modules/users/models/pending-registration", () => ({
  PendingRegistration: {
    findOneAndUpdate: mocks.pendingFindOneAndUpdate,
    findById: mocks.pendingFindById,
    updateOne: mocks.pendingUpdateOne,
    deleteOne: mocks.pendingDeleteOne,
    collection: {
      updateOne: mocks.pendingCollectionUpdateOne,
      findOne: mocks.pendingCollectionFindOne,
    },
  },
}));
vi.mock("@/backend/modules/users/models/user", () => ({
  User: {
    updateOne: mocks.userUpdateOne,
    exists: mocks.userExists,
  },
}));
vi.mock("@/backend/modules/organizations/models/organization", () => ({
  Organization: {
    updateOne: mocks.organizationUpdateOne,
    exists: mocks.organizationExists,
  },
}));
vi.mock("@/backend/modules/organizations/models/membership", () => ({
  OrganizationMembership: {
    updateOne: mocks.membershipUpdateOne,
    exists: mocks.membershipExists,
  },
}));

import { RegistrationProvisioningError, verifyRegistration } from "@/backend/auth/registration";

const AUTH_SECRET = "test-auth-secret-for-registration";
const EMAIL = "builder@example.ie";
const CODE = "123456";
const SESSION_TOKEN = "x".repeat(43);

function makeQuery<T>(result: T) {
  const query = {
    select: vi.fn(),
    lean: vi.fn(),
    exec: vi.fn().mockResolvedValue(result),
  };
  query.select.mockReturnValue(query);
  query.lean.mockReturnValue(query);
  return query;
}

function makePending(code: string, includeProvisioningIds = true) {
  return {
    _id: new Types.ObjectId(),
    ...(includeProvisioningIds
      ? { userId: new Types.ObjectId(), organizationId: new Types.ObjectId() }
      : {}),
    email: EMAIL,
    name: "Builder",
    company: "Example Construction",
    passwordHash: "password-hash",
    codeHash: createHmac("sha256", AUTH_SECRET).update(`verify:${EMAIL}:${code}`).digest("hex"),
  };
}

function mockSuccessfulWrites() {
  const writeResult = () => ({ exec: vi.fn().mockResolvedValue({ matchedCount: 1 }) });
  mocks.pendingUpdateOne.mockImplementation(writeResult);
  mocks.pendingCollectionUpdateOne.mockResolvedValue({ matchedCount: 1 });
  mocks.userUpdateOne.mockImplementation(writeResult);
  mocks.organizationUpdateOne.mockImplementation(writeResult);
  mocks.membershipUpdateOne.mockImplementation(writeResult);
  mocks.pendingDeleteOne.mockReturnValue({ exec: vi.fn().mockResolvedValue({ deletedCount: 1 }) });
}

describe("verifyRegistration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connectDatabase.mockResolvedValue(undefined);
    mocks.getServerEnv.mockReturnValue({ AUTH_SECRET });
    mocks.userExists.mockResolvedValue(null);
    mocks.organizationExists.mockResolvedValue(null);
    mocks.membershipExists.mockResolvedValue(null);
    mocks.pendingCollectionFindOne.mockResolvedValue(null);
    mockSuccessfulWrites();
  });

  it("provisions a verified account without a MongoDB transaction", async () => {
    const pending = makePending(CODE);
    mocks.pendingFindOneAndUpdate.mockReturnValue(makeQuery(pending));

    const result = await verifyRegistration(SESSION_TOKEN, CODE);

    expect(result.status).toBe("verified");
    expect(mocks.userUpdateOne).toHaveBeenCalledTimes(2);
    expect(mocks.organizationUpdateOne).toHaveBeenCalledTimes(1);
    expect(mocks.membershipUpdateOne).toHaveBeenCalledTimes(1);
    expect(mocks.pendingDeleteOne).toHaveBeenCalledWith({ _id: pending._id });
  });

  it("keeps the pending record when provisioning fails so the operation can be retried", async () => {
    const pending = makePending(CODE);
    mocks.pendingFindOneAndUpdate.mockReturnValue(makeQuery(pending));
    mocks.organizationUpdateOne.mockImplementationOnce(() => ({
      exec: vi.fn().mockRejectedValue(new Error("temporary database failure")),
    }));

    const failure = verifyRegistration(SESSION_TOKEN, CODE);
    await expect(failure).rejects.toBeInstanceOf(RegistrationProvisioningError);
    await expect(failure).rejects.toMatchObject({
      reason: "organization_write",
      cause: expect.objectContaining({ message: "temporary database failure" }),
    });
    expect(mocks.pendingDeleteOne).not.toHaveBeenCalled();
    expect(mocks.membershipUpdateOne).not.toHaveBeenCalled();

    mocks.pendingFindOneAndUpdate.mockReturnValue(makeQuery(pending));
    const result = await verifyRegistration(SESSION_TOKEN, CODE);

    expect(result.status).toBe("verified");
    expect(mocks.userUpdateOne.mock.calls[0][0]._id).toEqual(
      mocks.userUpdateOne.mock.calls[1][0]._id,
    );
    expect(mocks.pendingDeleteOne).toHaveBeenCalledWith({ _id: pending._id });
  });

  it("persists stable provisioning IDs for pending registrations created by older versions", async () => {
    const pending = makePending(CODE, false);
    mocks.pendingFindOneAndUpdate.mockReturnValue(makeQuery(pending));
    mocks.pendingCollectionFindOne.mockImplementation(() => {
      const userId = mocks.pendingCollectionUpdateOne.mock.calls[0][1].$set.userId;
      const organizationId = mocks.pendingCollectionUpdateOne.mock.calls[1][1].$set.organizationId;
      return { userId, organizationId };
    });

    const result = await verifyRegistration(SESSION_TOKEN, CODE);

    expect(result.status).toBe("verified");
    expect(mocks.pendingCollectionUpdateOne).toHaveBeenCalledTimes(2);
    expect(mocks.userUpdateOne.mock.calls[0][0]._id).toBe(
      mocks.pendingCollectionUpdateOne.mock.calls[0][1].$set.userId,
    );
    expect(mocks.organizationUpdateOne.mock.calls[0][0]._id).toBe(
      mocks.pendingCollectionUpdateOne.mock.calls[1][1].$set.organizationId,
    );
  });

  it("does not provision an account when the submitted code is incorrect", async () => {
    const pending = makePending(CODE);
    mocks.pendingFindOneAndUpdate.mockReturnValue(makeQuery(pending));

    const result = await verifyRegistration(SESSION_TOKEN, "654321");

    expect(result).toEqual({ status: "incorrect_code" });
    expect(mocks.userUpdateOne).not.toHaveBeenCalled();
    expect(mocks.pendingDeleteOne).not.toHaveBeenCalled();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const transactionMocks = vi.hoisted(() => ({
  connectDatabase: vi.fn(),
  challengeFindOneAndUpdate: vi.fn(),
  userUpdateOne: vi.fn(),
  startSession: vi.fn(),
  withTransaction: vi.fn(),
  endSession: vi.fn(),
  rollbackObserved: false,
}));

vi.mock("@/backend/auth/models/auth-rate-limit", () => ({
  AuthRateLimit: {
    updateOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    deleteOne: vi.fn(),
  },
}));
vi.mock("@/backend/auth/models/pre-auth-challenge", () => ({
  PreAuthChallenge: { findOneAndUpdate: transactionMocks.challengeFindOneAndUpdate },
}));
vi.mock("@/backend/modules/users/models/user", () => ({
  User: { updateOne: transactionMocks.userUpdateOne },
}));
vi.mock("@/backend/database/mongoose", () => ({
  connectDatabase: transactionMocks.connectDatabase,
}));

import { AuthRateLimit } from "@/backend/auth/models/auth-rate-limit";
import { PreAuthChallenge } from "@/backend/auth/models/pre-auth-challenge";
import { User } from "@/backend/modules/users/models/user";
import { preAuthRepository } from "@/backend/auth/pre-auth-repository";

describe("pre-auth rate-limit persistence", () => {
  beforeEach(() => vi.clearAllMocks());

  it("initializes the failures array before the atomic $size reservation", async () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const query = { lean: vi.fn(), exec: vi.fn().mockResolvedValue({ _id: "limit-1" }) };
    query.lean.mockReturnValue(query);
    vi.mocked(AuthRateLimit.updateOne).mockResolvedValue({} as never);
    vi.mocked(AuthRateLimit.findOneAndUpdate).mockReturnValue(query as never);

    await expect(preAuthRepository.reservePasswordAttempt("account-key", now)).resolves.toBe(true);

    expect(AuthRateLimit.updateOne).toHaveBeenNthCalledWith(
      1,
      { accountKey: "account-key" },
      {
        $setOnInsert: {
          failures: [],
          expiresAt: new Date(now.getTime() + 15 * 60_000),
        },
      },
      { upsert: true },
    );
    expect(AuthRateLimit.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        accountKey: "account-key",
        $expr: { $lt: [{ $size: { $ifNull: ["$failures", []] } }, 5] },
      }),
      expect.objectContaining({ $push: { failures: now } }),
      { returnDocument: "after" },
    );
  });
});

describe("MFA challenge transaction", () => {
  const session = {
    withTransaction: transactionMocks.withTransaction,
    endSession: transactionMocks.endSession,
  };
  const now = new Date("2026-12-04T10:00:00Z");

  beforeEach(() => {
    vi.clearAllMocks();
    const query = { select: vi.fn(), lean: vi.fn(), exec: vi.fn() };
    query.select.mockReturnValue(query);
    query.lean.mockReturnValue(query);
    query.exec.mockResolvedValue({
      tokenHash: "ticket-hash",
      userId: { toString: () => "user-1" },
      sessionVersion: 3,
      mfaRequired: true,
      enrollmentRequired: false,
      expiresAt: new Date(now.getTime() + 60_000),
      attempts: 0,
    });
    vi.mocked(PreAuthChallenge.findOneAndUpdate).mockReturnValue(query as never);
    transactionMocks.rollbackObserved = false;
    transactionMocks.withTransaction.mockImplementation(async (operation) => {
      try {
        return await operation();
      } catch (error) {
        transactionMocks.rollbackObserved = true;
        throw error;
      }
    });
    transactionMocks.endSession.mockResolvedValue(undefined);
    transactionMocks.startSession.mockResolvedValue(session);
    transactionMocks.connectDatabase.mockResolvedValue({ startSession: transactionMocks.startSession });
    vi.mocked(User.updateOne).mockResolvedValue({ modifiedCount: 1 } as never);
  });

  it("uses one session to consume a challenge and advance the TOTP counter", async () => {
    const result = await preAuthRepository.completeMfaChallenge(
      "ticket-hash",
      now,
      3,
      { totpCounter: 42 },
    );

    expect(result?.userId).toBe("user-1");
    const challengeOptions = vi.mocked(PreAuthChallenge.findOneAndUpdate).mock.calls[0]?.[2];
    const userUpdate = vi.mocked(User.updateOne).mock.calls[0];
    expect(challengeOptions?.session).toBe(session);
    expect(userUpdate?.[0]).toMatchObject({ sessionVersion: 3, mfaEnabledAt: { $exists: true } });
    expect(userUpdate?.[1]).toEqual({ $set: { mfaLastTotpCounter: 42 } });
    expect(userUpdate?.[2]?.session).toBe(session);
    expect(transactionMocks.withTransaction).toHaveBeenCalledOnce();
  });

  it("aborts challenge consumption if the factor update loses a race", async () => {
    vi.mocked(User.updateOne).mockResolvedValueOnce({ modifiedCount: 0 } as never);

    await expect(
      preAuthRepository.completeMfaChallenge("ticket-hash", now, 3, { recoveryHash: "code-hash" }),
    ).resolves.toBeNull();

    expect(transactionMocks.withTransaction).toHaveBeenCalledOnce();
    expect(transactionMocks.rollbackObserved).toBe(true);
    expect(PreAuthChallenge.findOneAndUpdate).toHaveBeenCalledOnce();
    expect(User.updateOne).toHaveBeenCalledOnce();
  });
});

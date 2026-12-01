import { describe, expect, it } from "vitest";
import { getActiveWorkspaceNavHref } from "@/frontend/features/workspace/workspace-navigation";

describe("getActiveWorkspaceNavHref", () => {
  const hrefs = ["", "documents", "documents/review", "documents/expiry"];

  it("selects only the most specific match for a nested route", () => {
    expect(getActiveWorkspaceNavHref("documents/review", hrefs)).toBe("documents/review");
  });

  it("keeps the most specific parent selected for deeper routes", () => {
    expect(getActiveWorkspaceNavHref("documents/review/123", hrefs)).toBe("documents/review");
    expect(getActiveWorkspaceNavHref("documents/worker/123", hrefs)).toBe("documents");
  });

  it("selects overview only at the workspace root", () => {
    expect(getActiveWorkspaceNavHref("", hrefs)).toBe("");
  });
});

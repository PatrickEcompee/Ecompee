import { describe, expect, it } from "vitest";
import {
  initialMockWorkspace,
  mockWorkspaceReducer,
} from "@/frontend/preview/mock-data";

describe("frontend mock workspace state", () => {
  it("adds a subcontractor and updates activity without mutating the shared initial state", () => {
    const next = mockWorkspaceReducer(initialMockWorkspace, {
      type: "add-subcontractor",
      record: {
        id: "sub-test",
        name: "Example Scaffolding",
        trade: "Scaffolding",
        contact: "Pat Example",
        email: "pat@example.test",
        status: "Review",
        workers: 0,
      },
    });

    expect(next.subcontractors[0]?.name).toBe("Example Scaffolding");
    expect(next.activities[0]?.label).toBe("Subcontractor added");
    expect(initialMockWorkspace.subcontractors.some((item) => item.id === "sub-test")).toBe(false);
  });

  it("records review outcomes, replacement reasons and a matching notice", () => {
    const state = {
      ...initialMockWorkspace,
      documents: [{
        id: "doc-02",
        name: "Insurance certificate",
        owner: "Cedarline Roofing",
        ownerType: "Company" as const,
        type: "Public liability insurance",
        uploaded: "Today",
        expiry: "30 Jun 2027",
        status: "Awaiting Review" as const,
        filename: "insurance.pdf",
      }],
    };
    const next = mockWorkspaceReducer(state, {
      type: "decide-document",
      id: "doc-02",
      status: "Rejected",
      reason: "Upload a complete certificate.",
    });

    expect(next.documents.find((item) => item.id === "doc-02")).toMatchObject({
      status: "Rejected",
      reason: "Upload a complete certificate.",
    });
    expect(next.notices[0]).toMatchObject({ label: "Replacement requested", read: false });
    expect(next.activities[0]?.detail).toContain("Cedarline Roofing");
  });

  it("does not change state when a document identifier is unknown", () => {
    expect(
      mockWorkspaceReducer(initialMockWorkspace, {
        type: "decide-document",
        id: "missing",
        status: "Accepted",
      }),
    ).toBe(initialMockWorkspace);
  });
});

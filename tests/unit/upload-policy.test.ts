import { describe, expect, it } from "vitest";
import { matchesFileSignature, validateUploadDeclaration } from "@/shared/constants/uploads";

describe("upload policy", () => {
  it("accepts PDF, JPG and PNG files up to 10 MB", () => {
    expect(
      validateUploadDeclaration({
        fileName: "Policy.PDF",
        contentType: "application/pdf",
        size: 1,
      }),
    ).toBe("ok");
    expect(
      validateUploadDeclaration({ fileName: "card.jpeg", contentType: "image/jpeg", size: 500 }),
    ).toBe("ok");
    expect(
      validateUploadDeclaration({
        fileName: "card.png",
        contentType: "image/png",
        size: 10 * 1024 * 1024,
      }),
    ).toBe("ok");
  });

  it("rejects other types, mismatched extensions, empty and oversized files", () => {
    expect(
      validateUploadDeclaration({ fileName: "a.svg", contentType: "image/svg+xml", size: 10 }),
    ).toBe("unsupported_type");
    expect(
      validateUploadDeclaration({ fileName: "a.png", contentType: "application/pdf", size: 10 }),
    ).toBe("unsupported_type");
    expect(
      validateUploadDeclaration({ fileName: "a.pdf", contentType: "application/pdf", size: 0 }),
    ).toBe("empty");
    expect(
      validateUploadDeclaration({
        fileName: "a.pdf",
        contentType: "application/pdf",
        size: 10 * 1024 * 1024 + 1,
      }),
    ).toBe("too_large");
  });

  it("checks file signatures against the declared type", () => {
    expect(matchesFileSignature("application/pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(
      true,
    );
    expect(matchesFileSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(
      matchesFileSignature(
        "image/png",
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe(true);
    expect(matchesFileSignature("image/png", new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(false);
    expect(matchesFileSignature("application/pdf", new Uint8Array([0x25]))).toBe(false);
  });
});

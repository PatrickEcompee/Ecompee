"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { CheckCircle2, CircleAlert, FileUp, ShieldCheck } from "lucide-react";

type UploadState = "ready" | "expired" | "invalid";

export function UploadPreview({ state }: { state: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const mode: UploadState = state === "expired" || state === "invalid" ? state : "ready";
  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setError("");
    setComplete(false);
    if (!selected) return setFile(null);
    if (!/[.]pdf$/i.test(selected.name) && !/[.](jpe?g|png)$/i.test(selected.name))
      return setError("Choose a PDF, JPG or PNG file.");
    if (selected.size > 10 * 1024 * 1024)
      return setError("The selected file is larger than 10 MB.");
    setFile(selected);
  }

  return (
    <section className="upload-card">
      <Image
        className="upload-logo"
        src="/branding/ecompee-logo.png"
        alt="ECOMPEE"
        width={1700}
        height={400}
        priority
      />
      <span className="upload-state-icon">
        {mode === "ready" ? <FileUp size={23} /> : <CircleAlert size={23} />}
      </span>
      <p className="eyebrow">Secure document upload</p>
      <h1>
        {mode === "ready"
          ? "Provide your requested document"
          : mode === "expired"
            ? "This upload link has expired"
            : "This upload link is invalid"}
      </h1>
      {mode !== "ready" ? (
        <>
          <p>
            {mode === "expired"
              ? "Ask your contractor contact to send a new request link."
              : "We could not validate this link. Check that you used the complete address from your request."}
          </p>
          <p className="upload-security-note">
            <ShieldCheck size={15} /> No files can be submitted from an inactive link.
          </p>
        </>
      ) : (
        <>
          <p>
            Requested document: <strong>—</strong>
          </p>
          <p className="upload-recipient">
            Requested by — · Link valid for this request only
          </p>
          <input
            ref={input}
            hidden
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={chooseFile}
          />
          <button className="upload-dropzone" type="button" onClick={() => input.current?.click()}>
            <FileUp size={23} />
            <strong>{file ? file.name : "Choose a file to upload"}</strong>
            <span>PDF, JPG or PNG · Up to 10 MB</span>
          </button>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {complete && (
            <p className="upload-success" role="status">
              <CheckCircle2 size={16} /> Upload preview complete. The file was not transferred or
              stored.
            </p>
          )}
          {file && (
            <div className="upload-actions">
              <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              <button
                type="button"
                onClick={() => {
                  setComplete(true);
                }}
              >
                Preview submit
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setComplete(false);
                  if (input.current) input.current.value = "";
                }}
              >
                Remove
              </button>
            </div>
          )}
          <p className="upload-security-note">
            <ShieldCheck size={15} /> Private upload links should only show the requested documents.
          </p>
        </>
      )}
    </section>
  );
}

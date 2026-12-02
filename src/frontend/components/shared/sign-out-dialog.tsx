"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/frontend/components/ui/dialog";
import { Button } from "@/frontend/components/ui/button";

type SignOutDialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode | null;
};

export function SignOutDialog({ open: controlledOpen, onOpenChange, trigger }: SignOutDialogProps) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const dialogOpen = controlledOpen ?? open;

  function handleOpenChange(nextOpen: boolean) {
    if (controlledOpen === undefined) setOpen(nextOpen);
    onOpenChange?.(nextOpen);
  }

  async function confirmSignOut() {
    setSigningOut(true);
    setError("");

    try {
      await signOut({ callbackUrl: "/login" });
    } catch {
      setError("Could not sign out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
      {trigger === null ? null : (
        <DialogTrigger asChild>
          {trigger ?? (
            <button
              type="button"
              aria-label="Sign out"
              className="text-muted hover:bg-surface-raised hover:text-foreground rounded-lg p-2"
            >
              <LogOut size={16} />
            </button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="h-1 bg-[var(--accent)]" />
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--accent)]">
              <LogOut size={20} aria-hidden="true" />
            </span>
            <DialogTitle className="text-subheading">Sign out?</DialogTitle>
          </div>
          <DialogDescription className="text-body-small max-w-[38ch] leading-6 text-[var(--muted)]">
            You’ll be signed out of ECOMPEE and returned to the login page.
          </DialogDescription>
          {error && (
            <p role="alert" className="text-body-small mt-4 text-[var(--danger)]">
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:flex-row sm:justify-end sm:px-6">
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={signingOut}>
              Stay signed in
            </Button>
          </DialogClose>
          <Button type="button" onClick={confirmSignOut} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

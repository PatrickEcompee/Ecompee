"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="top-right"
      toastOptions={{ className: "!border-border !bg-surface !text-foreground" }}
    />
  );
}

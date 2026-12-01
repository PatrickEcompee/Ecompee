import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonStyles } from "@/frontend/components/ui/button";
import { cn } from "@/shared/utils/cn";

export function Pagination({
  previousHref,
  nextHref,
}: {
  previousHref?: string;
  nextHref?: string;
}) {
  return (
    <nav aria-label="Pagination" className="flex items-center justify-end gap-2">
      <a
        href={previousHref ?? "#"}
        aria-disabled={!previousHref}
        tabIndex={previousHref ? undefined : -1}
        className={cn(
          buttonStyles({ variant: "secondary", size: "sm" }),
          !previousHref && "pointer-events-none opacity-50",
        )}
      >
        <ChevronLeft aria-hidden="true" size={14} />
        Previous
      </a>
      <a
        href={nextHref ?? "#"}
        aria-disabled={!nextHref}
        tabIndex={nextHref ? undefined : -1}
        className={cn(
          buttonStyles({ variant: "secondary", size: "sm" }),
          !nextHref && "pointer-events-none opacity-50",
        )}
      >
        Next
        <ChevronRight aria-hidden="true" size={14} />
      </a>
    </nav>
  );
}

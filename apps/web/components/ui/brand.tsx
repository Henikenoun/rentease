import Link from "next/link";
import { cn } from "@/lib/cn";

export function Brand({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link className={cn("brand", className)} href="/" aria-label="RentEase, accueil">
      <span className="brand__mark" aria-hidden="true">
        <span />
        <span />
      </span>
      {!compact && (
        <span className="brand__word">
          Rent<span>Ease</span>
        </span>
      )}
    </Link>
  );
}

import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

interface PanelProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  elevated?: boolean;
}

export function Panel({ children, className, elevated, ...props }: PanelProps) {
  return (
    <section className={cn("panel", elevated && "panel--elevated", className)} {...props}>
      {children}
    </section>
  );
}

import { ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function ContextualGuide({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: { label: string; href: string };
}) {
  return (
    <aside className="contextual-guide" aria-label="Conseil pour cette page">
      <span className="contextual-guide__icon">
        <Lightbulb size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
      {action && (
        <Link href={action.href}>
          {action.label} <ArrowRight size={14} />
        </Link>
      )}
    </aside>
  );
}

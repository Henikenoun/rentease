import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

export function ResourceState({
  status,
  error,
  onRetry,
  label = "vos données",
}: {
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
  onRetry: () => void;
  label?: string;
}) {
  if (status === "loading" || status === "idle") {
    return (
      <div className="resource-skeleton" role="status" aria-label={`Chargement de ${label}`}>
        <span />
        <span />
        <span />
      </div>
    );
  }

  if (status === "error") {
    return (
      <Panel className="resource-error" role="alert">
        <span className="resource-error__icon">
          <AlertCircle size={20} />
        </span>
        <div>
          <strong>Nous n’avons pas pu charger {label}.</strong>
          <p>{error ?? "Vérifiez votre connexion puis réessayez."}</p>
        </div>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
          Réessayer
        </Button>
      </Panel>
    );
  }

  return null;
}

export function ResourceEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?:
    | { label: string; href: string; onClick?: never }
    | { label: string; onClick: () => void; href?: never };
}) {
  return (
    <Panel className="resource-error resource-empty" role="status">
      <span className="resource-error__icon">
        <Inbox size={20} />
      </span>
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      {action &&
        (action.href ? (
          <Link className="button button--secondary button--sm" href={action.href}>
            {action.label}
          </Link>
        ) : (
          <Button variant="secondary" size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
    </Panel>
  );
}

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function MetricCard({
  label,
  value,
  detail,
  trend,
  trendDirection = "up",
  icon,
  tone = "sage",
}: {
  label: string;
  value: string;
  detail?: string;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  icon?: ReactNode;
  tone?: "sage" | "coral" | "blue" | "amber";
}) {
  const TrendIcon = trendDirection === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <article className={cn("metric-card", `metric-card--${tone}`)}>
      <div className="metric-card__top">
        <span>{label}</span>
        {icon && <span className="metric-card__icon">{icon}</span>}
      </div>
      <strong>{value}</strong>
      <div className="metric-card__foot">
        {trend && (
          <span className={cn("metric-trend", `metric-trend--${trendDirection}`)}>
            {trendDirection !== "neutral" && <TrendIcon size={13} aria-hidden="true" />}
            {trend}
          </span>
        )}
        {detail && <small>{detail}</small>}
      </div>
    </article>
  );
}

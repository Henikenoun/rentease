import { Building2, DoorOpen } from "lucide-react";
import { cn } from "@/lib/cn";

export function PropertyVisual({
  name,
  floor,
  unitNumber,
  compact = false,
}: {
  name: string;
  floor?: number | null;
  unitNumber?: string | null;
  compact?: boolean;
}) {
  const seed = [...name].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const tone = ["forest", "coral", "blue", "amber"][seed % 4] ?? "forest";

  return (
    <div className={cn("property-visual", `property-visual--${tone}`, compact && "property-visual--compact")}>
      <div className="property-visual__ambient" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="property-visual__plan" aria-hidden="true">
        <span className="property-visual__room property-visual__room--living">
          <i />
          <i />
        </span>
        <span className="property-visual__room property-visual__room--bedroom">
          <i />
        </span>
        <span className="property-visual__room property-visual__room--service" />
        <span className="property-visual__door" />
      </div>
      <span className="property-visual__label">
        <Building2 size={15} />
        {floor === null || floor === undefined ? "Plan du logement" : `Étage ${floor}`}
      </span>
      {unitNumber && (
        <span className="property-visual__unit">
          <DoorOpen size={14} /> Lot {unitNumber}
        </span>
      )}
    </div>
  );
}

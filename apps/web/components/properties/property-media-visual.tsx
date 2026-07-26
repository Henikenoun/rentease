"use client";

import { Building2, DoorOpen } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { PropertyVisual } from "@/components/properties/property-visual";
import { cn } from "@/lib/cn";
import type { ApiMedia } from "@/types/api";

export function PropertyMediaVisual({
  media,
  name,
  floor,
  unitNumber,
  compact = false,
  preload = false,
}: {
  media?: ApiMedia | null;
  name: string;
  floor?: number | null;
  unitNumber?: string | null;
  compact?: boolean;
  preload?: boolean;
}) {
  const url = media?.url ?? null;
  const [imageState, setImageState] = useState<{
    url: string | null;
    status: "loading" | "loaded" | "failed";
  }>({ url, status: "loading" });
  const status =
    imageState.url === url ? imageState.status : "loading";

  if (!media || !url || status === "failed") {
    return (
      <PropertyVisual
        compact={compact}
        floor={floor}
        name={name}
        unitNumber={unitNumber}
      />
    );
  }

  return (
    <div
      className={cn(
        "property-visual",
        "property-media-visual",
        compact && "property-visual--compact",
        status === "loaded" && "property-media-visual--loaded",
      )}
    >
      <Image
        alt={media.altText?.trim() || `Vue de ${name}`}
        className="property-media-visual__image"
        fill
        onError={() => setImageState({ url, status: "failed" })}
        onLoad={() => setImageState({ url, status: "loaded" })}
        preload={preload}
        quality={82}
        sizes={
          compact
            ? "(max-width: 640px) 100vw, (max-width: 1180px) 50vw, 380px"
            : "(max-width: 840px) 100vw, 48vw"
        }
        src={url}
        unoptimized={media.source === "MINIO"}
      />
      <span className="property-media-visual__veil" aria-hidden="true" />
      <span className="property-visual__label">
        <Building2 size={15} />
        {floor === null || floor === undefined ? "Votre logement" : `Étage ${floor}`}
      </span>
      {unitNumber && (
        <span className="property-visual__unit">
          <DoorOpen size={14} /> Lot {unitNumber}
        </span>
      )}
    </div>
  );
}

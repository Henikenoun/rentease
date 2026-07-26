"use client";

import { useMemo, useState } from "react";
import { PropertyMediaVisual } from "@/components/properties/property-media-visual";
import { propertyImages } from "@/lib/property-media";
import type { ApiMedia } from "@/types/api";

export function PropertyGallery({
  media,
  name,
  floor,
  unitNumber,
}: {
  media?: ApiMedia[] | null;
  name: string;
  floor?: number | null;
  unitNumber?: string | null;
}) {
  const images = useMemo(() => propertyImages(media), [media]);
  const [activeId, setActiveId] = useState<string | null>(
    images[0]?.id ?? null,
  );

  const active =
    images.find((item) => item.id === activeId) ?? images[0] ?? null;

  return (
    <div className="property-gallery">
      <PropertyMediaVisual
        floor={floor}
        media={active}
        name={name}
        preload
        unitNumber={unitNumber}
      />
      {images.length > 1 && (
        <div
          className="property-gallery__thumbnails"
          aria-label="Choisir une photo du logement"
        >
          {images.map((item, index) => (
            <button
              aria-label={`Afficher la photo ${index + 1}`}
              aria-pressed={item.id === active?.id}
              key={item.id}
              onClick={() => setActiveId(item.id)}
              type="button"
            >
              <PropertyMediaVisual
                compact
                floor={floor}
                media={item}
                name={name}
                unitNumber={unitNumber}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

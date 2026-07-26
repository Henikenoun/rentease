import { describe, expect, it } from "vitest";
import { propertyCover, propertyImages } from "@/lib/property-media";
import type { ApiMedia } from "@/types/api";

const createMedia = (
  id: string,
  sortOrder: number,
  url: string | null,
): ApiMedia => ({
  id,
  kind: "IMAGE",
  source: "EXTERNAL_URL",
  originalName: `${id}.jpg`,
  mimeType: "image/remote",
  sizeBytes: 0,
  sortOrder,
  url,
  createdAt: `2026-07-2${sortOrder}T00:00:00.000Z`,
});

describe("property media helpers", () => {
  it("filters unusable entries and sorts the gallery by display order", () => {
    const images = propertyImages([
      createMedia("second", 2, "https://images.unsplash.com/second"),
      createMedia("hidden", 1, null),
      createMedia("first", 0, "https://images.unsplash.com/first"),
    ]);

    expect(images.map((item) => item.id)).toEqual(["first", "second"]);
  });

  it("prefers the explicit cover and otherwise uses the first gallery image", () => {
    const gallery = [
      createMedia("second", 2, "https://images.unsplash.com/second"),
      createMedia("first", 0, "https://images.unsplash.com/first"),
    ];

    expect(propertyCover({ coverMedia: null, media: gallery })?.id).toBe(
      "first",
    );
    expect(
      propertyCover({
        coverMedia: createMedia(
          "cover",
          4,
          "https://images.unsplash.com/cover",
        ),
        media: gallery,
      })?.id,
    ).toBe("cover");
  });
});

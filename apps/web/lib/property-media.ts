import type { ApiMedia, ApiProperty } from "@/types/api";

export function propertyImages(media?: ApiMedia[] | null): ApiMedia[] {
  return [...(media ?? [])]
    .filter(
      (item) =>
        item.kind === "IMAGE" &&
        typeof item.url === "string" &&
        item.url.length > 0,
    )
    .sort(
      (left, right) =>
        left.sortOrder - right.sortOrder ||
        left.createdAt.localeCompare(right.createdAt),
    );
}

export function propertyCover(
  property?: Pick<ApiProperty, "coverMedia" | "media"> | null,
): ApiMedia | null {
  if (!property) return null;
  if (property.coverMedia?.url) return property.coverMedia;
  return propertyImages(property.media)[0] ?? null;
}

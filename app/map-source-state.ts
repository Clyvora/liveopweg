function mapErrorUrl(error?: { message?: string; url?: string }): URL | null {
  const reportedUrl = error?.url ?? /^Failed to fetch: (\S+)$/.exec(error?.message ?? "")?.[1];
  if (!reportedUrl) return null;

  try {
    return new URL(reportedUrl);
  } catch {
    return null;
  }
}

export function failedBaseMaps(event: { sourceId?: string; error?: { message?: string; url?: string } }): string[] {
  if (event.sourceId && ["base-standard", "base-light", "base-satellite"].includes(event.sourceId)) return [event.sourceId];

  const url = mapErrorUrl(event.error);
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password) return [];

  if (url.hostname === "tile.openstreetmap.org") return ["base-standard"];
  if (url.hostname === "tiles.openfreemap.org") return ["base-light"];
  if (url.hostname === "service.pdok.nl" && url.pathname.startsWith("/hwh/luchtfotorgb/")) return ["base-satellite"];
  return [];
}

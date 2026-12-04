import { describe, expect, it } from "vitest";
import { failedBaseMaps } from "./map-source-state";

describe("map background failures", () => {
  it.each(["base-standard", "base-light", "base-satellite"])("identifies %s by source ID", sourceId => {
    expect(failedBaseMaps({ sourceId })).toEqual([sourceId]);
  });

  it.each([
    ["https://tile.openstreetmap.org/5/16/10.png", "base-standard"],
    ["https://tiles.openfreemap.org/planet", "base-light"],
    ["https://service.pdok.nl/hwh/luchtfotorgb/wmts/tile", "base-satellite"],
  ])("recognizes %s as a configured map source", (url, sourceId) => {
    expect(failedBaseMaps({ error: { url } })).toEqual([sourceId]);
    expect(failedBaseMaps({ error: { message: `Failed to fetch: ${url}` } })).toEqual([sourceId]);
  });

  it.each([
    "http://tile.openstreetmap.org/tile",
    "https://tile.openstreetmap.org:8443/tile",
    "https://tile.openstreetmap.org.example.test/tile",
    "https://example:example@tiles.openfreemap.org/planet",
    "https://maps.example.test/tile",
    "https://service.pdok.nl/kadaster/brt-achtergrondkaart/tile",
    "/tile",
    "not a URL",
  ])("ignores an error URL outside the configured sources (%s)", url => {
    expect(failedBaseMaps({ error: { url } })).toEqual([]);
  });

  it("uses the structured URL when both fields are present", () => {
    expect(failedBaseMaps({ error: {
      url: "https://maps.example.test/tile",
      message: "Failed to fetch: https://tiles.openfreemap.org/planet",
    } })).toEqual([]);
  });

  it("ignores unrelated messages that mention a map source", () => {
    expect(failedBaseMaps({ error: { message: "Invalid style for https://tiles.openfreemap.org/planet" } })).toEqual([]);
    expect(failedBaseMaps({ sourceId: "rail-fleet", error: { message: "Invalid geometry" } })).toEqual([]);
  });
});

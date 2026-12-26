import { describe, expect, it } from "vitest";
import { isSantaSeason, santaLapMs, santaPosition, santaRoute } from "./santa-train";

const live = { hostname: "www.liveopweg.nl", search: "?kerst=1" };

describe("Santa's train", () => {
  it("only runs from 6 up to and including 26 December, Dutch time", () => {
    expect(isSantaSeason(Date.parse("2026-12-05T22:59:00Z"), live)).toBe(false);
    expect(isSantaSeason(Date.parse("2026-12-05T23:01:00Z"), live)).toBe(true);
    expect(isSantaSeason(Date.parse("2026-12-26T22:59:00Z"), live)).toBe(true);
    expect(isSantaSeason(Date.parse("2026-12-26T23:01:00Z"), live)).toBe(false);
    expect(isSantaSeason(Date.parse("2026-07-01T12:00:00Z"), { ...live, hostname: "localhost" })).toBe(true);
  });
  it("drives a closed round within the Netherlands without jumps", () => {
    for (const [lng, lat] of santaRoute) {
      expect(lng).toBeGreaterThan(4.2); expect(lng).toBeLessThan(6.7);
      expect(lat).toBeGreaterThan(51.3); expect(lat).toBeLessThan(53.3);
    }
    const start = Math.ceil(Date.parse("2026-12-26T12:00:00Z") / santaLapMs) * santaLapMs;
    let previous = santaPosition(start - 1_000);
    for (let at = start; at < start + santaLapMs; at += 1_000) {
      const place = santaPosition(at);
      expect(Math.hypot((place[0] - previous[0]) * 68.5, (place[1] - previous[1]) * 111.2)).toBeLessThan(1);
      previous = place;
    }
  });
});

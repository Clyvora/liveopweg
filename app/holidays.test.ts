import { describe, expect, it } from "vitest";
import { sparkAt } from "./fireworks";
import { countdown, easterSunday, holidayAt, holidayRides, newYear, newYearPause, newYearShift, southRoute, steamerRoute } from "./holidays";
import { santaRoute } from "./santa-train";

const live = { hostname: "www.liveopweg.nl", search: "?feest=kerst" };
const on = (date: string) => holidayAt(Date.parse(date), live);
const day = (date: string) => on(`${date}T12:00:00Z`);

describe("holidays", () => {
  it("starts and ends at midnight in the Netherlands", () => {
    expect(on("2026-12-30T22:59:00Z")).toBeNull();
    expect(on("2026-12-30T23:01:00Z")).toBe("newyear");
    expect(on("2027-01-01T22:59:00Z")).toBe("newyear");
    expect(on("2027-01-01T23:01:00Z")).toBeNull();
  });
  it("knows the holidays that move", () => {
    expect([2025, 2026, 2027].map(year => new Date(easterSunday(year)).toISOString().slice(0, 10))).toEqual(["2025-04-20", "2026-04-05", "2027-03-28"]);
    expect(["2027-02-06", "2027-02-07", "2027-02-09", "2027-02-10"].map(day)).toEqual([null, "carnival", "carnival", null]);
    expect(["2025-04-26", "2025-04-27", "2027-04-27"].map(day)).toEqual(["kingsday", null, "kingsday"]);
    expect(["2027-08-06", "2027-08-07", "2027-08-08", "2027-08-09"].map(day)).toEqual([null, "pride", "pride", null]);
    expect(day("2027-10-31")).toBe("halloween");
    expect(["2026-11-13", "2026-11-14", "2026-12-05", "2026-12-06", "2026-12-26", "2026-12-27"].map(day))
      .toEqual([null, "sinterklaas", "sinterklaas", "christmas", "christmas", null]);
  });
  it("shows another holiday on a local network only", () => {
    const summer = Date.parse("2027-07-01T12:00:00Z");
    expect(holidayAt(summer, live)).toBeNull();
    expect(holidayAt(summer, { hostname: "192.168.10.231", search: "?feest=vuurwerk" })).toBe("newyear");
    expect(holidayAt(summer, { hostname: "localhost", search: "?feest=toString" })).toBeNull();
  });
  it("names the right year", () => {
    expect(newYear(Date.parse("2026-12-31T22:59:00Z"))).toEqual({ year: 2027, started: false, seconds: 60 });
    expect(newYear(Date.parse("2026-12-31T23:01:00Z"))).toEqual({ year: 2027, started: true, seconds: 0 });
    expect(newYear(Date.parse("2026-12-31T22:59:59.500Z")).seconds).toBe(1);
    expect(countdown(newYear(Date.parse("2026-12-31T07:00:00Z")).seconds)).toBe("16:00:00");
  });

  it("moves the clock only on a local machine", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    expect(newYear(now + newYearShift(now, { hostname: "localhost", search: "?nog=12" })).seconds).toBe(12);
    expect(newYearShift(now, { hostname: "liveopweg.nl", search: "?nog=12" })).toBe(0);
  });

  it("keeps rockets rare until the last minute", () => {
    expect(newYearPause(3_600, -3_600)).toBe(180_000);
    expect(newYearPause(60, -60)).toBe(10_000);
    expect(newYearPause(10, -10)).toBe(3_000);
    expect(newYearPause(0, 60)).toBe(15_000);
    expect(newYearPause(0, 7_200)).toBe(180_000);
  });

  it("lets sparks spread out first and fall afterwards", () => {
    const spark = { x: 1, y: 0 };
    expect(sparkAt(spark, 0, 2.7, .5)).toEqual({ x: 0, y: 0 });
    expect(sparkAt(spark, .5, 2.7, .5).x).toBeGreaterThan(.7);
    expect(sparkAt(spark, 2, 2.7, .5).y).toBeGreaterThan(.7);
  });
  it("drives closed rounds without jumps", () => {
    for (const [lng, lat] of santaRoute) {
      expect(lng).toBeGreaterThan(4.2); expect(lng).toBeLessThan(6.7);
      expect(lat).toBeGreaterThan(51.3); expect(lat).toBeLessThan(53.3);
    }
    for (const route of [santaRoute, southRoute, steamerRoute]) {
      const [first, last] = [route[0]!, route.at(-1)!];
      expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeLessThan(.01);
    }
    const lap = 1_200_000, start = Math.ceil(Date.parse("2026-12-26T12:00:00Z") / lap) * lap;
    for (const { position } of Object.values(holidayRides)) {
      let previous = position(start - 1_000);
      for (let at = start; at < start + lap; at += 1_000) {
        const place = position(at);
        expect(Math.hypot((place[0] - previous[0]) * 68.5, (place[1] - previous[1]) * 111.2)).toBeLessThan(1);
        previous = place;
      }
    }
  });
});

import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { busFrontUrl } from "./bus-fronts";
import { serviceTrainFront, trainFrontUrl } from "./train-fronts";
import fleet from "./bus-fleet.json";

describe("vehicle portraits", () => {
  it("only resolves exact fleet/unit pairs", () => {
    expect(busFrontUrl(" qbuzz ", 6414)).toBe("/buses/fronts/28.webp");
    expect(busFrontUrl("Qbuzz", "6522")).toBe("/buses/fronts/30.webp");
    expect(busFrontUrl("GVB", 433)).toBe("/buses/fronts/224.webp");
    expect(busFrontUrl("Bravo (Arriva)", 30)).toBe("/buses/fronts/225.webp");
    expect(busFrontUrl("RRReis (Transdev/Connexxion)", 1155)).toBe("/buses/fronts/227.webp");
    expect(busFrontUrl("Arriva Limburg", 1155)).toBe("/buses/fronts/bus.webp");
    for (const result of [busFrontUrl(), busFrontUrl("Qbuzz"), busFrontUrl("GVB", "6414"),
      busFrontUrl("Qbuzz", "../6414"), busFrontUrl("Qbuzz", "9200")]) {
      expect(result).toBe("/buses/fronts/bus.webp");
    }
  });
  it("references files in the static asset directory", () => {
    const urls = new Set([busFrontUrl()]);
    for (const [operator, rows] of Object.entries(fleet)) {
      for (const [unit, id] of Object.entries(rows)) {
        const url = busFrontUrl(operator, unit);
        expect(url).toBe(`/buses/fronts/${id}.webp`);
        urls.add(url);
      }
    }
    for (const url of urls) expect(existsSync("public" + url)).toBe(true);
  });
  it("keeps PBA distinct from PBKA", () => {
    expect(trainFrontUrl(serviceTrainFront("Eurostar", "PBA"))).toBe("/trains/fronts/eurostar-pba.webp");
    expect(serviceTrainFront("Eurostar", "PBKA")).toBe("eurostar-pbka");
    expect(serviceTrainFront("Eurostar", null)).toBeNull();
  });
});

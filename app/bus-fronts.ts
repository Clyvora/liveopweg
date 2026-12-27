import inventory from "./bus-fleet.json";

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const fleets = new Map(Object.entries(inventory).map(([operator, vehicles]) =>
  [normalize(operator), new Map(Object.entries(vehicles))] as const
));

// A service number does not identify a vehicle. Only accept an explicit fleet and unit.
export function busFrontUrl(operator?: string | null, unit?: string | number | null): string {
  const id = fleets.get(normalize(operator ?? ""))?.get(String(unit ?? "").trim());
  return `/buses/fronts/${id ?? "bus"}.webp`;
}

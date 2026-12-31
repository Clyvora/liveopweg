import { santaRoute } from "./santa-train";

export type Holiday = "newyear" | "carnival" | "kingsday" | "pride" | "halloween" | "sinterklaas" | "christmas";
/** Names for `?feest=` on a local machine or network, to see a holiday on another day. */
export const holidayPreviews: Record<string, Holiday> = {
  vuurwerk: "newyear", carnaval: "carnival", koningsdag: "kingsday", pride: "pride", halloween: "halloween", sinterklaas: "sinterklaas", kerst: "christmas",
};

const dayMs = 86_400_000;
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" });
const local = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/;

/** Easter Sunday (Meeus, Jones and Butcher). */
export function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, n % 31 + 1);
}

/** The first given weekday (0 is Sunday) on or after a date. */
function weekdayFrom(date: number, weekday: number) {
  return date + (weekday - new Date(date).getUTCDay() + 7) % 7 * dayMs;
}

/** The holiday asked for with `?feest=`, only on a local machine or network. */
export function holidayPreview(location: Pick<Location, "hostname" | "search">): Holiday | null {
  const preview = local.test(location.hostname) ? new URLSearchParams(location.search).get("feest") : null;
  return preview && Object.hasOwn(holidayPreviews, preview) ? holidayPreviews[preview]! : null;
}

/** The holiday of today in the Netherlands, if there is one. */
export function holidayAt(now: number, location: Pick<Location, "hostname" | "search">): Holiday | null {
  const preview = holidayPreview(location);
  if (preview) return preview;
  const [year, month, day] = calendar.format(now).split("-").map(Number) as [number, number, number];
  const today = Date.UTC(year, month - 1, day);
  const between = (from: number, to: number) => today >= from && today <= to;
  if (month === 12 && day === 31 || month === 1 && day === 1) return "newyear";
  const easter = easterSunday(year);
  if (between(easter - 49 * dayMs, easter - 47 * dayMs)) return "carnival";
  // King's Day moves to Saturday when 27 April is a Sunday.
  const kingsday = Date.UTC(year, 3, 27);
  if (today === (new Date(kingsday).getUTCDay() === 0 ? kingsday - dayMs : kingsday)) return "kingsday";
  // The Canal Parade in Amsterdam is on the first Saturday of August.
  const parade = weekdayFrom(Date.UTC(year, 7, 1), 6);
  if (between(parade, parade + dayMs)) return "pride";
  if (month === 10 && day === 31) return "halloween";
  // Sinterklaas arrives on the first Saturday after 11 November and leaves after 5 December.
  if (between(weekdayFrom(Date.UTC(year, 10, 12), 6), Date.UTC(year, 11, 5))) return "sinterklaas";
  return between(Date.UTC(year, 11, 6), Date.UTC(year, 11, 26)) ? "christmas" : null;
}

type Point = [number, number];
/** The clock decides the place, so everybody sees the same train at the same spot. */
function roundTrip(route: readonly Point[], lapMs: number) {
  const distances: number[] = [];
  route.forEach(([lng, lat], index) => {
    const previous = route[index - 1];
    distances.push(previous ? distances[index - 1]! + Math.hypot((lng - previous[0]) * 68.5, (lat - previous[1]) * 111.2) : 0);
  });
  return (now: number): Point => {
    const target = now % lapMs / lapMs * distances.at(-1)!;
    const next = Math.max(1, distances.findIndex(distance => distance >= target));
    const from = route[next - 1]!, to = route[next]!;
    const length = distances[next]! - distances[next - 1]!;
    const share = length ? (target - distances[next - 1]!) / length : 0;
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
  };
}

/** The part of the round through Brabant and Limburg, there and back. */
const south = santaRoute.filter(([, lat]) => lat < 51.75);
export const southRoute = [...south, ...south.slice(0, -1).reverse()];
/** Open water of the IJsselmeer. */
export const steamerRoute: Point[] = [[5.22, 52.8], [5.27, 52.87], [5.28, 52.95], [5.24, 53], [5.17, 52.96], [5.15, 52.88], [5.22, 52.8]];

const wholeCountry = roundTrip(santaRoute, 1_200_000);
type Copy = { label: string; title: string; text: string };
type Ride = { image: string; position: (now: number) => Point; nl: Copy; en: Copy };
const joke = { nl: "Dit is een grapje, geen echte trein.", en: "This is a joke, not a real train." };

export const holidayRides: Record<Exclude<Holiday, "newyear">, Ride> = {
  carnival: { image: "/trains/feest/carnaval.svg", position: roundTrip(southRoute, 1_200_000),
    nl: { label: "De carnavalstrein, een grapje", title: "Alaaf! De Carnavalstrein", text: `Hossend door Brabant en Limburg. ${joke.nl}` },
    en: { label: "The carnival train, a joke", title: "Alaaf! The Carnival Train", text: `Dancing through Brabant and Limburg. ${joke.en}` } },
  kingsday: { image: "/trains/feest/koningsdag.svg", position: wholeCountry,
    nl: { label: "De oranje trein, een grapje voor Koningsdag", title: "De Oranjetrein", text: `Fijne Koningsdag! ${joke.nl}` },
    en: { label: "The orange train, a King's Day joke", title: "The Orange Train", text: `Happy King's Day! ${joke.en}` } },
  pride: { image: "/trains/feest/pride.svg", position: wholeCountry,
    nl: { label: "De regenboogtrein, versiering voor Pride", title: "De Regenboogtrein", text: "Fijne Pride! Deze trein is versiering, geen echte trein." },
    en: { label: "The rainbow train, a Pride decoration", title: "The Rainbow Train", text: "Happy Pride! This train is a decoration, not a real train." } },
  halloween: { image: "/trains/feest/halloween.svg", position: wholeCountry,
    nl: { label: "De spooktrein, een grapje voor Halloween", title: "Boe! De Spooktrein", text: `Deze stopt nergens. ${joke.nl}` },
    en: { label: "The ghost train, a Halloween joke", title: "Boo! The Ghost Train", text: `It never stops anywhere. ${joke.en}` } },
  sinterklaas: { image: "/trains/feest/stoomboot.svg", position: roundTrip(steamerRoute, 1_200_000),
    nl: { label: "De stoomboot van Sinterklaas, een grapje", title: "Zie ginds komt de stoomboot", text: "Sinterklaas vaart een rondje op het IJsselmeer. Dit is een grapje, geen echte boot." },
    en: { label: "The steamer of Sinterklaas, a joke", title: "Sinterklaas is on his way", text: "His steamer sails around the IJsselmeer. This is a joke, not a real boat." } },
  christmas: { image: "/trains/kerstman.svg", position: wholeCountry,
    nl: { label: "De trein van de Kerstman, een kerstgrapje", title: "Ho ho ho! De Kersttrein", text: "De Kerstman rijdt een rondje door Nederland. Dit is een grapje, geen echte trein. Fijne kerst!" },
    en: { label: "Santa's train, a Christmas joke", title: "Ho ho ho! Santa's train", text: "Santa is taking a trip around the Netherlands. This is a joke, not a real train. Merry Christmas!" } },
};

/** The year that begins at midnight, or the one that just did, and the seconds until then. */
export function newYear(now: number) {
  const [year, month] = calendar.format(now).split("-").map(Number) as [number, number];
  const next = month === 1 ? year : year + 1;
  // In winter midnight in the Netherlands is 23:00 UTC.
  const seconds = Math.ceil((Date.UTC(next - 1, 11, 31, 23) - now) / 1_000);
  return { year: next, started: month === 1, seconds: Math.max(0, seconds) };
}

/** Milliseconds between rockets: rare on the day itself, busier in the last minute and in the first ten minutes of the year. */
export function newYearPause(left: number, since: number) {
  if (since >= 0) return since < 600 ? 15_000 : 180_000;
  return left > 60 ? 180_000 : 3_000 + Math.max(0, left - 10) / 50 * 7_000;
}

/** Hours, minutes and seconds, such as 08:05:09. */
export function countdown(seconds: number) {
  return [Math.floor(seconds / 3_600), Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
}

/** `?nog=15` on a local machine or network moves the clock to 15 seconds before the new year, to see midnight early. */
export function newYearShift(now: number, location: Pick<Location, "hostname" | "search">) {
  const left = new URLSearchParams(location.search).get("nog");
  if (!left || !/^\d{1,5}$/.test(left) || !local.test(location.hostname)) return 0;
  const year = Number(calendar.format(now).slice(0, 4));
  return Date.UTC(year, 11, 31, 23) - Number(left) * 1_000 - now;
}

const settingKey = "liveopweg-holidays";
const changed = "liveopweg-holidays-changed";
export function holidaysShown() {
  try { return localStorage.getItem(settingKey) !== "off"; } catch { return true; }
}
export function showHolidays(shown: boolean) {
  localStorage.setItem(settingKey, shown ? "on" : "off");
  window.dispatchEvent(new Event(changed));
}
export function onHolidaysChanged(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(changed, listener); window.removeEventListener("storage", listener); };
}
